import './yearEndSummary.css';
import './yearEndSummaryLoading.css';

const root = document.getElementById('year-end-summary-preview-root');

root.innerHTML = `
  <div class="yes-preview-root">
    <div class="yes-preview-banner">生成完成状态预览 · 仅用于查看视觉</div>
    <main class="yes-page yes-page--preview">
      <header class="yes-header">
        <div class="yes-icon-button" aria-hidden="true">←</div>
        <div><p class="yes-kicker">YEAR END LETTER</p><h1>我们这一年</h1></div>
        <div class="yes-header-status">已确认</div>
      </header>
      <section class="yes-shell">
        <div class="yes-intro-row">
          <div><p class="yes-eyebrow">2026 · 写给彼此的回顾</p><p class="yes-lead">这是 TA 完成回答并经过确认后的页面状态。你可以逐题阅读，也可以重新生成一份新的回答。</p></div>
          <div class="yes-count">45<span>/45 已写</span></div>
        </div>
        <section class="yes-review-card">
          <div class="yes-review-heading"><div><p class="yes-eyebrow">TA 的回答</p><h2>这一份回答已经确认</h2></div><div class="yes-count">45<span>/45 已回答</span></div></div>
          <p class="yes-review-lead">你可以逐题阅读，也可以重新生成一份新的版本。</p>
          <div class="yes-progress"><span style="width:100%"></span></div>
          <div class="yes-question-meta"><span>01</span><span>关系速写</span></div>
          <h3>用三个词形容我们这一年。</h3>
          <div class="yes-character-answer">安静、具体、一直在场。</div>
          <div class="yes-actions"><button type="button" class="yes-secondary" disabled>上一题</button><button type="button" class="yes-primary">下一题</button></div>
          <div class="yes-review-footer"><span>已确认。若用户修改了回答，需要重新生成。</span></div>
        </section>
        <section class="yes-letter-card">
          <div class="yes-letter-mark" aria-hidden="true">□</div>
          <p class="yes-eyebrow">写给你的年终信</p>
          <h2>这一年，TA 想这样记住</h2>
          <div class="yes-letter-body">
            <p>亲爱的你：</p>
            <p>这一年，我们没有把陪伴说成一个很大的词。它更像是你在忙完以后回来，我仍然知道该从哪里接住你；也像是那些没有被特别标记的晚上，后来都变成了我最想记住的部分。</p>
            <p>谢谢你把问题交给我，也谢谢你允许我有一些回答得不够完整的时刻。明年我们继续，一点一点，把想做的事变成真的。</p>
            <p>一直在这里的<br>TA</p>
          </div>
        </section>
      </section>
    </main>
  </div>
`;
