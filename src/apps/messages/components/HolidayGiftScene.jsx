import React from 'react';

import './holidayGift.css';

const HolidayGiftScene = ({ variant, title, desc }) => {
  const isNewYear = variant === 'new-year';

  return (
    <section className={`holiday-gift-scene${isNewYear ? ' holiday-gift-scene--new-year' : ' holiday-gift-scene--christmas'}`}>
      <div className="holiday-gift-scene__glow" aria-hidden="true" />
      <div className="holiday-gift-scene__stars" aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => <i key={index} />)}
      </div>

      <div className="holiday-gift-stage" aria-hidden="true">
        <div className="holiday-gift-card-rise">
          {isNewYear ? (
            <div className="holiday-gift-year-card">
              <strong>2027</strong>
              <span>new beginnings</span>
            </div>
          ) : (
            <div className="holiday-gift-tree-card">
              <span className="holiday-tree-star">★</span>
              <span className="holiday-tree-shape" />
              <span className="holiday-tree-trunk" />
              <b>with love</b>
            </div>
          )}
        </div>

        <div className="holiday-gift-box">
          <div className="holiday-gift-box__lid" />
          <div className="holiday-gift-box__body" />
          <div className="holiday-gift-box__ribbon holiday-gift-box__ribbon--vertical" />
          <div className="holiday-gift-box__ribbon holiday-gift-box__ribbon--horizontal" />
          <div className="holiday-gift-box__bow"><i /><i /><b /></div>
        </div>
      </div>

      <div className="holiday-gift-copy">
        <h2>{title}</h2>
        <p>{desc}</p>
      </div>
    </section>
  );
};

export default HolidayGiftScene;
