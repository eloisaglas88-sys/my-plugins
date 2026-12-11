(() => {
  const { metro, patcher, ui } = vendetta;
  const { findByName, findByProps, findByStoreName } = metro;
  const { React, ReactNative } = metro.common;
  const { View, Text, Pressable } = ReactNative;

  // Candidate names of the bio component (may differ between Discord versions)
  const NAMES = [
    "UserProfileBio",
    "UserProfileAboutMe",
    "UserProfileBioSection",
    "AboutMeSection",
  ];

  const unpatches = [];

  function toast(msg) {
    try {
      ui.toasts.showToast(msg, ui.assets.getAssetIDByName("toast_copy_link"));
    } catch (e) {
      console.log("[CopyBio]", msg);
    }
  }

  function copy(text) {
    const cb =
      metro.common.clipboard ?? findByProps("setString") ?? ReactNative.Clipboard;
    cb.setString(text);
  }

  function getBio(props) {
    const direct =
      props.bio ??
      props.user?.bio ??
      props.profile?.bio ??
      props.userProfile?.bio;
    if (typeof direct === "string" && direct.trim()) return direct;

    const userId = props.userId ?? props.user?.id;
    if (!userId) return null;
    try {
      const store = findByStoreName("UserProfileStore");
      const bio = store?.getUserProfile?.(userId)?.bio;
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
        View,
        null,
        ret,
        React.createElement(
          Pressable,
          {
            hitSlop: 8,
            style: {
              alignSelf: "flex-start",
              paddingHorizontal: 16,
              paddingVertical: 6,
            },
            onPress: () => {
              try {
                copy(bio);
                toast("Bio copied");
              } catch (e) {
                toast("Copy failed");
              }
            },
          },
          React.createElement(
            Text,
            { style: { color: "#00A8FC", fontSize: 14, fontWeight: "600" } },
            "Copy"
          )
        )
      );
    } catch (e) {
      return ret;
    }
  }

  return {
    onLoad() {
      let patched = 0;
      for (const name of NAMES) {
        try {
          const mod = findByName(name, false);
          if (!mod || typeof mod.default !== "function") continue;
          unpatches.push(
            patcher.after("default", mod, (args, ret) => addButton(args[0], ret))
          );
          patched++;
        } catch (e) {
          console.log("[CopyBio] failed to patch", name, e);
        }
      }
      if (!patched) toast("Copy Bio: bio component not found");
    },
    onUnload() {
      for (const un of unpatches) un();
      unpatches.length = 0;
    },
  };
})()
