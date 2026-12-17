import React from 'react';
import { MailOpen } from 'lucide-react';

export default function YearEndLetter({ letter }) {
  if (!letter) return null;
  return (
    <section className="yes-letter-card">
      <div className="yes-letter-mark"><MailOpen size={18} /></div>
      <p className="yes-eyebrow">写给你的年终信</p>
      <h2>这一年，TA 想这样记住</h2>
      <div className="yes-letter-body">{letter.split(/\n{2,}/).map((paragraph, index) => <p key={`${index}-${paragraph.slice(0, 8)}`}>{paragraph}</p>)}</div>
    </section>
  );
}
