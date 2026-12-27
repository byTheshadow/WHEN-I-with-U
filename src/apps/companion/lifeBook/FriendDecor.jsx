import React from 'react';

export function FlowerDecor() {
  return <svg className="lb-illust lb-illust-flower" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M32 40c-4 6-5 13-3 20" stroke="#55b49b" strokeWidth="2.6" />
      <path d="M31 48c-6-5-12-3-14 2 6 3 11 3 14-2Zm-2 6c5-5 11-4 13 0-4 4-9 5-13 0Z" fill="#bcebdc" stroke="#55b49b" strokeWidth="2.1" />
      <path d="M29 13c-2-5-8-6-11-2-3 4 0 9 4 10-6-1-10 3-9 8 1 5 7 6 11 3-4 4-3 10 2 12 5 2 9-2 9-7 1 6 7 8 11 5 4-3 3-9-2-12 6 2 11-2 10-7-1-5-7-7-11-3 4-5 1-10-4-11-5-1-8 2-10 4Z" fill="#ffd5df" stroke="#e87e9c" strokeWidth="2.3" />
      <circle cx="33" cy="27" r="7" fill="#fff1b8" stroke="#d9a83b" strokeWidth="2.2" />
      <circle cx="31" cy="25" r="1.1" fill="#fff" stroke="none" />
    </g>
  </svg>;
}

export function CameraDecor() {
  return <svg className="lb-illust lb-illust-camera" viewBox="0 0 58 54" aria-hidden="true" focusable="false">
    <g strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.3">
      <path d="M12 15h8l3-5h12l3 5h8c3 0 5 2 5 5v23c0 3-2 5-5 5H12c-3 0-5-2-5-5V20c0-3 2-5 5-5Z" fill="#fff" stroke="#6aafe0" />
      <path d="M7 23h44" fill="none" stroke="#6aafe0" />
      <circle cx="29" cy="33" r="11" fill="#d5f5ea" stroke="#55b49b" />
      <circle cx="29" cy="33" r="5" fill="#a6dcf4" stroke="#6aafe0" />
      <circle cx="43" cy="19" r="2.3" fill="#ffb0c3" stroke="#e87e9c" strokeWidth="1.5" />
    </g>
  </svg>;
}

export function ButtonDecor() {
  return <svg className="lb-illust lb-illust-button" viewBox="0 0 58 50" aria-hidden="true" focusable="false">
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d="M34 35c5 1 8 4 9 9 3-1 4-3 5-5" stroke="#e88da4" strokeWidth="2" strokeDasharray="3 3" />
      <circle cx="27" cy="24" r="18" fill="#fff8d9" stroke="#dfa94e" strokeWidth="2.4" />
      <circle cx="27" cy="24" r="13" stroke="#f4d58d" strokeWidth="1.6" />
      <g fill="#e6b568" stroke="none">
        <circle cx="22" cy="19" r="2" /><circle cx="32" cy="19" r="2" />
        <circle cx="22" cy="29" r="2" /><circle cx="32" cy="29" r="2" />
      </g>
      <path d="m22 19 10 10m0-10L22 29" stroke="#fff" strokeWidth="1.2" />
    </g>
  </svg>;
}
