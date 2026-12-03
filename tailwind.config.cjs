module.exports = {
  darkMode: "class",
  content: ["./ambar_redesign/index.html", "./ambar_redesign/app.js"],
  theme: { extend: {
    colors: { "primary-amber": "#f59e0b", "accent-fiery": "#e11d48", "surface-base": "#121214", "surface-card": "#18181c", "surface-elevated": "#222228" },
    fontFamily: { sans: ["Inter", "sans-serif"], heading: ["Montserrat", "sans-serif"] },
    maxWidth: { "container-max": "1280px" },
  } },
};
