(() => {
  const { metro, patcher, ui } = vendetta;
  const { findByProps, findByStoreName } = metro;
  const { React, ReactNative } = metro.common;
  const { View, Text, Pressable } = ReactNative;

  const STRICT = /^(User)?(Profile)?(Bio|AboutMe)(Section|Card|Content|Text)?$/;
  const LOOSE = /bio|aboutme|about_me/i;
  const unpatches = [];
  const done = new WeakSet();
  let timer = null;

  function toast(msg) {
    try {
      ui.toasts.showToast(msg, ui.assets.getAssetIDByName("toast_copy_link"));
    } catch (e) {
      console.log("[CopyBio]", msg);
    }
  }

  function copy(text) {
    const cb = metro.common.clipboard ?? findByProps("setString") ?? ReactNative.Clipboard;
    cb.setString(text);
  }

  function getBio(props) {
    const direct =
      props.bio ?? props.user?.bio ?? props.profile?.bio ??
      props.userProfile?.bio ?? props.text ?? props.children;
    if (typeof direct === "string" && direct.trim()) return direct;
    const userId = props.userId ?? props.user?.id;
    if (!userId) return null;
    try {
      const bio = findByStoreName("UserProfileStore")?.getUserProfile?.(userId)?.bio;
      return typeof bio === "string" && bio.trim() ? bio : null;
    } catch (e) {
      return null;
    }
  }

  function addButton(props, ret) {
    try {
      if (!ret || !props) return ret;
      const bio = getBio(props);
      if (!bio) return ret;
      return React.createElement(
        View, null, ret,
        React.createElement(
          Pressable,
          {
            hitSlop: 8,
            style: { alignSelf: "flex-start", paddingVertical: 6 },
            onPress: () => {
              try { copy(bio); toast("Bio copied"); } catch (e) { toast("Copy failed"); }
            },
          },
          React.createElement(Text, { style: { color: "#00A8FC", fontSize: 14, fontWeight: "600" } }, "Copy")
        )
      );
    } catch (e) {
      return ret;
    }
  }

  function scan(patch) {
    const found = [];
    let patched = 0;
    const mods = metro.modules ?? globalThis.modules ?? {};
    for (const id in mods) {
      try {
        const exp = mods[id]?.publicModule?.exports;
        if (!exp || typeof exp !== "object") continue;
        const fn = exp.default;
        if (typeof fn !== "function") continue;
        const name = fn.displayName || fn.name || "";
        if (!LOOSE.test(name)) continue;
        found.push(id + ":" + name);
        if (patch && STRICT.test(name) && !done.has(exp)) {
          done.add(exp);
          unpatches.push(patcher.after("default", exp, (args, ret) => addButton(args[0], ret)));
          patched++;
        }
      } catch (e) {}
    }
    return { found, patched };
  }

  return {
    onLoad() {
      let tries = 0;
      const run = () => {
        const r = scan(true);
        if (r.patched) toast("Copy Bio: patched " + r.patched);
        if (++tries >= 40) { clearInterval(timer); timer = null; }
      };
      run();
      timer = setInterval(run, 3000);
    },
    onUnload() {
      if (timer) clearInterval(timer);
      timer = null;
      for (const un of unpatches) un();
      unpatches.length = 0;
    },
    settings: () =>
      React.createElement(
        View, { style: { padding: 16 } },
        React.createElement(
          Pressable,
          {
            style: { backgroundColor: "#5865F2", padding: 14, borderRadius: 8 },
            onPress: () => {
              const r = scan(true);
              try { copy(r.found.join("\n") || "none"); } catch (e) {}
              toast("Found " + r.found.length + ", patched " + r.patched + " (copied)");
            },
          },
          React.createElement(Text, { style: { color: "#fff", fontWeight: "600", textAlign: "center" } }, "Scan and copy names")
        )
      ),
  };
})()