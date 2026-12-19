export default function Peaks() {
  return (
    <svg
      className="landscape"
      aria-hidden="true"
      viewBox="0 0 800 270"
      width="100%"
      height="100%"
      preserveAspectRatio="xMidYMid slice"
      style={{ position: "absolute", inset: 0 }}
    >
      <defs>
        <linearGradient id="crestSky" x2=".12" y2="1">
          <stop stopColor="#639ecf" />
          <stop offset=".58" stopColor="#deeff2" />
          <stop offset="1" stopColor="#ffe1bb" />
        </linearGradient>
        <linearGradient id="crestShade" x2=".15" y2="1">
          <stop stopColor="#164a78" />
          <stop offset="1" stopColor="#4884ad" />
        </linearGradient>
        <linearGradient id="crestHaze" x2=".9" y2="-.18">
          <stop stopColor="#092646" />
          <stop offset=".47" stopColor="#092646" stopOpacity=".65" />
          <stop offset=".93" stopColor="#102c59" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="crestBottom" x2="0" y2="1">
          <stop offset=".42" stopColor="#04254a" stopOpacity="0" />
          <stop offset="1" stopColor="#041d38" stopOpacity=".8" />
        </linearGradient>
      </defs>
      <path fill="url(#crestSky)" d="M0 0H800V270H0Z" />
      <circle cx="650" cy="83" r="35" fill="#fff4d9" opacity=".96" />
      <path
        fill="#fff"
        opacity=".45"
        d="M800 104l-114 2-55-4 79-2 30-6 26 3 34-8zM296 64l95-6 23-6 39 1 50 7z"
      />
      <path
        fill="#91b4cc"
        d="M0 180L400 107l49 27 23-4 95-55 89 45 54-15 28 3 36-19 26 21v160H0Z"
      />
      <path
        fill="#5d8cb1"
        d="M310 225l98-95 75-22 16 8 24-23 21 7 33-19 46 49 28 4 43-23 28 16 24-3 54-33v179H310Z"
      />
      <path
        fill="#e2f0fa"
        d="M646 146l48-35 28 16 24-3 54-33-22 25-31 17-17 1-28 17 10-16-16-6-19 13 9-13z"
      />
      <path
        fill="url(#crestShade)"
        d="M183 270l49-55 82-64 29-29 15 5 59-50 31 20 19 1 37-32 11-2 29-29 13 14 8 3 11 14 6-2 25 32 11 2 6 11 15 5 23 28 48 24 53 46 47 4v65Z"
      />
      <path
        fill="#bfdff1"
        d="M234 214l110-92 11 5 62-50-8 20-20 21-2 16-34 39 6-19-58 43 5-16zM356 209l64-79 22-12 27-22 35-30 11-2 29-29-7 29-15 21-4 26-19 10-25 35 5-22-56 65 21-50-24 27-13 2-47 43z"
      />
      <path
        fill="#fff3df"
        d="M325 141l19-19 14 5 59-50 31 20 19 1-34 15-3-18-10-6-11 8-9 12-24 11-29 26 3-13zM427 130l77-64 11-2 29-29 13 14 8 3 11 14 6-2 25 32-14-10-13-14-9 3-14-15-10 2-3-16-17 25-10 3-18 21 1-12-21 17-12 4z"
      />
      <path
        fill="#8db2cc"
        d="M544 46l3 16 10-2 14 15 9-3 13 14-13-6 26 41-25-22-12-6-2-11-10-12 4 21-12 24 10-9-7 19-29 48 18-59-2-33zM609 101l5 8 15 5 23 28 48 24-36-8-20-17-15-6 6-2-26-16z"
      />
      <path
        fill="#d3e8f7"
        d="M492 171l31-49 6-20 10-16-10 33-6 23-15 20 1-10zM561 130l16-24 13 16 26 40-34-30 3 12-9-18-29 40zM702 187l-45-16-36-30 19 9 12 14z"
      />
      <path
        fill="#224e76"
        d="M800 128l-43 30-32 6-54 40-30-10-68 31-34-7-122 52h383z"
      />
      <path
        fill="#123859"
        d="M800 174l-37 5-35 23-36 8-39 28-29 3-82 29h258ZM0 105l163 50 134 58 59 9 70 48H0Z"
      />
      <path fill="url(#crestHaze)" d="M0 0H800V270H0Z" />
      <path fill="url(#crestBottom)" d="M0 0H800V270H0Z" />
    </svg>
  );
}
