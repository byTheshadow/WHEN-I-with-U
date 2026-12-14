import React, { useMemo } from 'react';

const STICKERS = ['snowman', 'pine', 'hat', 'mitten', 'cocoa'];

const hashSeed = (seed) => {
  const text = String(seed ?? '');
  let total = 0;
  for (let index = 0; index < text.length; index += 1) {
    total = (total + text.charCodeAt(index) * (index + 3)) % 997;
  }
  return total;
};

const Flake = () => (
  <g fill="none" stroke="#86afdc" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M24 24 V4 M18 7 L24 13 L30 7" />
    <path d="M24 24 V44 M18 41 L24 35 L30 41" />
    <path d="M24 24 L6.5 14.3 M8.8 20.3 L16.7 18.7 L12.2 11.7" />
    <path d="M24 24 L41.5 33.7 M39.2 27.7 L31.3 29.3 L35.8 36.3" />
    <path d="M24 24 L41.5 14.3 M39.2 20.3 L31.3 18.7 L35.8 11.7" />
    <path d="M24 24 L6.5 33.7 M8.8 27.7 L16.7 29.3 L12.2 36.3" />
  </g>
);

const stickerPaths = {
  snowman: (
    <>
      <g fill="#fff" stroke="#8fb0d6" strokeWidth="1.5">
        <circle cx="24" cy="34" r="12" />
        <circle cx="24" cy="17" r="9" />
      </g>
      <path d="M16 23q8 5 16 0l1 4q-9 5-18 0zM29 26l4 10-5 1-2-10z" fill="#e79aa6" />
      <path d="M17 9h14l-2-8H19zM13 9h22v3H13z" fill="#6c86ad" />
      <g fill="#46597a">
        <circle cx="21" cy="16" r="1.3" />
        <circle cx="27" cy="16" r="1.3" />
        <circle cx="24" cy="33" r="1.3" />
        <circle cx="24" cy="39" r="1.3" />
      </g>
      <path d="M24 18l8 2-8 2z" fill="#f2a66b" />
    </>
  ),
  pine: (
    <>
      <path d="M21 38h6v8h-6z" fill="#a98a7c" />
      <path d="M24 3L35 18h-5l10 12h-6l9 10H5l9-10H8l10-12h-5z" fill="#7fb3b8" stroke="#7fb3b8" strokeWidth="2" strokeLinejoin="round" />
      <path d="M24 3L35 18q-4-3-6 0-3-4-5-1-3-3-5 1-3-3-6 0z" fill="#fff" />
      <path d="M14 30q4-4 7-1 4-4 7 0 3-3 6 1" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  hat: (
    <>
      <path d="M9 34C9 17 16 11 24 11s15 6 15 23z" fill="#a9a6e0" />
      <path d="M11 26l4-4 5 4 4-4 4 4 5-4 4 4" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinejoin="round" />
      <rect x="6" y="32" width="36" height="10" rx="5" fill="#fff" stroke="#a9a6e0" strokeWidth="1.5" />
      <circle cx="24" cy="9" r="6" fill="#fff" stroke="#a9a6e0" strokeWidth="1.5" />
    </>
  ),
  mitten: (
    <>
      <path d="M13 34V17C13 1 35 1 35 17v5c4-7 12-3 8 4l-9 10z" fill="#eaa5b4" />
      <rect x="11" y="32" width="26" height="11" rx="4" fill="#fff" stroke="#eaa5b4" strokeWidth="1.5" />
      <g stroke="#fff" strokeWidth="2" strokeLinecap="round">
        <path d="M24 13v12M19 16l10 6M29 16l-10 6" />
      </g>
    </>
  ),
  cocoa: (
    <>
      <path d="M34 25h3a6 6 0 010 12h-4" fill="none" stroke="#8fb0d6" strokeWidth="3" />
      <path d="M10 21h25v13a9 9 0 01-9 9h-7a9 9 0 01-9-9z" fill="#fff" stroke="#8fb0d6" strokeWidth="1.5" />
      <path d="M22.500 38c-10-6-4-13 0-8 4-5 10 2 0 8z" fill="#e79aa6" />
      <path d="M18 17q-4-4 0-8t0-7M27 17q-4-4 0-8t0-7" fill="none" stroke="#8fb0d6" strokeWidth="2" strokeLinecap="round" />
    </>
  ),
};

const WinterIceBubbleDeco = ({ isUser = false, seed }) => {
  const sticker = useMemo(
    () => STICKERS[hashSeed(seed) % STICKERS.length],
    [seed],
  );

  return (
    <span className={`winter-ice-deco${isUser ? ' is-user' : ''}`} aria-hidden="true">
      <i className="winter-ice-shine" />
      <svg className="winter-ice-main" viewBox="0 0 48 48">{stickerPaths[sticker]}</svg>
      <svg className="winter-ice-mini" viewBox="0 0 48 48"><Flake /></svg>
      <svg className="winter-ice-tiny" viewBox="0 0 48 48"><Flake /></svg>
    </span>
  );
};

export default WinterIceBubbleDeco;
