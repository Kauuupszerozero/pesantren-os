/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#142B45",
          light: "#1E3F66",
          dark: "#0D1E31",
        },
        secondary: {
          DEFAULT: "#16866A",
          light: "#1EA382",
          dark: "#106550",
        },
        accent: {
          DEFAULT: "#D6AE55",
          light: "#E4C47A",
          dark: "#B58E38",
        },
        canvas: "#F5F7FA",
        surface: "#FFFFFF",
      },
      fontFamily: {
        sans: ['"Inter"', "system-ui", "sans-serif"],
        heading: ['"Plus Jakarta Sans"', '"Inter"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
