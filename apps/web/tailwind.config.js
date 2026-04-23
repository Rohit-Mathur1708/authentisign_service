/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: {
          50: "#f0eaff",
          100: "#d9ccff",
          200: "#b899ff",
          300: "#9b6dff",
          400: "#8347ff",
          500: "#7c3aed",
          600: "#6d28d9",
          700: "#5b21b6",
          800: "#4c1d95",
          900: "#3b0f82",
        },
        surface: {
          DEFAULT: "#070714",
          50: "#13112a",
          100: "#0f0e22",
          200: "#0b0a1c",
          300: "#090818",
        },
        accent: {
          purple: "#7c3aed",
          violet: "#a855f7",
          indigo: "#6366f1",
          blue: "#3b82f6",
          pink: "#ec4899",
          amber: "#f59e0b",
          coral: "#f97316",
        },
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
    },
  },
  plugins: [],
};
