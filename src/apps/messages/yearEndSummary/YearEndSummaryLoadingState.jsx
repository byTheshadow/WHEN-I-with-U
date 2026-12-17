import React from 'react';
import './yearEndSummaryLoading.css';

export default function YearEndSummaryLoadingState({ title, detail }) {
  return (
    <main className="yes-page yes-page--center" role="status" aria-live="polite">
      <div className="yes-loading-card">
        <span className="yes-loading-orbit" aria-hidden="true" />
        <p className="yes-eyebrow">YEAR END LETTER</p>
        <h1>{title}</h1>
        <p>{detail}</p>
        <div className="yes-loading-dots" aria-hidden="true"><i /><i /><i /></div>
      </div>
    </main>
  );
}
