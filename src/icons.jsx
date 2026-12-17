import React from "react";

const paper = (
  <>
    <path fill="url(#white)" stroke="#577796" d="M3 1h9l5 5v13H3z" />
    <path fill="#a5c5ec" d="M12 1v5h5" />
    <path stroke="#6b8eb6" d="M6 8h8M6 11h8M6 14h6" />
  </>
);
const mail = (
  <>
    <rect
      x="1"
      y="4"
      width="18"
      height="13"
      rx="1"
      fill="url(#gold)"
      stroke="#906b25"
    />
    <path d="M2 16l8-7 8 7M1 5l9 7 9-7" fill="#fff3bc" stroke="#ad802c" />
  </>
);
const plus = <path d="M14 9v10m-5-5h10" stroke="#298427" strokeWidth="3.5" />;
const user = (
  <>
    <path fill="url(#blue)" stroke="#275991" d="M2 18q0-8 8-8t8 8z" />
    <circle cx="10" cy="6" r="5" fill="#ffd69b" stroke="#aa6739" />
    <path d="M5 6q0-6 6-5 5 1 4 5l-4-3z" fill="#985627" />
  </>
);
const folder = (
  <path
    fill="url(#gold)"
    stroke="#a57a29"
    d="M1 16V4h7l2 2h8v3H4l-3 7 3-7h16l-3 8H1z"
  />
);
const check = (
  <path d="M2 10l5 6L18 3" fill="none" stroke="#33862a" strokeWidth="3.5" />
);
const icons = {
  paper,
  mail,
  folder,
  user,
  check,
  new: (
    <>
      {paper}
      {plus}
    </>
  ),
  send: (
    <>
      {mail}
      <path fill="#276bbc" d="M8 11h6V8l6 5-6 6v-3H8z" />
    </>
  ),
  home: (
    <path
      fill="url(#blue)"
      stroke="#335985"
      d="M1 10l9-9 9 9h-3v8h-4v-6H8v6H4v-8z"
    />
  ),
  inbox: (
    <>
      {mail}
      <path d="M1 12h5l2 3h4l2-3h5v7H1z" fill="url(#blue)" stroke="#435f79" />
    </>
  ),
  star: (
    <path
      fill="url(#gold)"
      stroke="#b37c03"
      d="M10 1l3 6 6 1-5 4 1 7-5-3-6 3 2-7-5-4 6-1z"
    />
  ),
  clock: (
    <>
      <circle
        cx="10"
        cy="10"
        r="8"
        fill="white"
        stroke="#cf4130"
        strokeWidth="2"
      />
      <path stroke="#4c5366" strokeWidth="2" fill="none" d="M10 4v7l4 2" />
    </>
  ),
  edit: (
    <>
      {paper}
      <path d="M6 16l1-4L17 2l3 3L10 15z" fill="url(#gold)" stroke="#a56c1c" />
    </>
  ),
  book: (
    <>
      <rect
        x="3"
        y="2"
        width="14"
        height="16"
        rx="1"
        fill="url(#blue)"
        stroke="#234879"
      />
      <path stroke="white" d="M6 3v14m2-10h7M8 9h6" />
      <path stroke="#34516c" strokeWidth="2" d="M1 6h4m-4 5h4m-4 4h4" />
    </>
  ),
  back: <path fill="#c45332" d="M9 2L0 10l9 8v-5q7-1 10 5 0-11-10-11z" />,
  next: <path fill="#337ac5" d="M11 2l9 8-9 8v-5q-7-1-10 5Q1 7 11 7z" />,
  sync: (
    <>
      <path
        d="M3 10a7 7 0 0 1 13-4M17 10a7 7 0 0 1-13 4"
        fill="none"
        stroke="#368339"
        strokeWidth="2.5"
      />
      <path fill="#368339" d="M18 1v7h-7zM2 19v-7h7z" />
    </>
  ),
  search: (
    <>
      <circle
        cx="8"
        cy="8"
        r="6"
        fill="url(#white)"
        stroke="#486c8c"
        strokeWidth="2"
      />
      <path stroke="#345175" strokeWidth="3" d="M12 12l6 6" />
    </>
  ),
  calendar: (
    <>
      <rect x="2" y="3" width="16" height="15" fill="white" stroke="#536783" />
      <path stroke="#d64a3b" strokeWidth="4" d="M2 5h16" />
      <path stroke="#557396" d="M6 10h8m-8 3h8M8 8v8m4-8v8" />
    </>
  ),
  route: (
    <>
      <path stroke="#436484" fill="none" d="M10 6v4H4v4m6-4h6v4" />
      <path
        fill="url(#blue)"
        stroke="#315178"
        d="M6 1h8v6H6zM1 13h6v6H1zm12 0h6v6h-6z"
      />
    </>
  ),
  flag: (
    <path
      fill="#d53b31"
      stroke="#922e26"
      d="M4 19V2q4-3 7 0t6 0v9q-3 3-6 0t-7 0z"
    />
  ),
  ok: (
    <>
      {paper}
      {check}
    </>
  ),
  logo: <image href="/static/logo.svg?v=11" width="20" height="20" />,
};
export function Defs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }}>
      <defs>
        {[
          ["blue", "#9ecff9", "#3275bb"],
          ["white", "#fff", "#dde8f6"],
          ["gold", "#fff69c", "#f1ad25"],
        ].map(([id, a, b]) => (
          <linearGradient key={id} id={id} x2="0" y2="100%">
            <stop stopColor={a} />
            <stop offset="100%" stopColor={b} />
          </linearGradient>
        ))}
      </defs>
    </svg>
  );
}
export default function I({ n, size = 16 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 20 21">
      {icons[n] || paper}
    </svg>
  );
}
