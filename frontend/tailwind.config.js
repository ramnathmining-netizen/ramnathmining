/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // We are adding lighter industrial shades here
        slate: {
          650: '#334155', // Softer background
          750: '#1e293b', // Deep header
          850: '#0f172a', // Darkest accents
        },
        // Ensuring your Yellow is the "Industrial Gold" standard
        mining: {
          yellow: '#eab308', 
        }
      },
    },
  },
  plugins: [],
}