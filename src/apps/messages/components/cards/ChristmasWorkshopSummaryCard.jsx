import { optimizedStaticImageUrl } from '../../../../utils/optimizedStaticImage';
import React from 'react';
import { CHRISTMAS_ASSET_ROOT } from '../../../christmas/christmasConstants';
import './ChristmasWorkshopSummaryCard.css';

const ChristmasWorkshopSummaryCard = ({ message }) => {
  const metadata = message?.metadata || {};
  const productionSummary = metadata.productionSummary || '制作摘要暂时没有留下。';
  const memoryContent = metadata.memoryContent || '共同记忆暂时没有留下。';

  return (
    <div className="christmas-summary-row">
      <article className="christmas-summary-card" aria-label="圣诞姜饼屋制作摘要">
        <div className="christmas-summary-window" aria-hidden="true">
          <div className="christmas-summary-snow christmas-summary-snow--far" />
          <div className="christmas-summary-snow christmas-summary-snow--near" />
          <img src={optimizedStaticImageUrl(`${CHRISTMAS_ASSET_ROOT}/01-house/gingerbread-house-finished.png`)} decoding="async" alt="" />
        </div>
        <div className="christmas-summary-body">
          <div className="christmas-summary-en">MERRY CHRISTMAS</div>
          <h3>我们把一间小屋做完了</h3>
          <p className="christmas-summary-lede">这是一张从冬夜工作台带回聊天里的小卡片。</p>
          <div className="christmas-summary-section">
            <span>制作摘要</span>
            <p>{productionSummary}</p>
          </div>
          <div className="christmas-summary-section christmas-summary-section--memory">
            <span>共同记忆</span>
            <p>{memoryContent}</p>
          </div>
          <p className="christmas-summary-foot">已保存到你们的共同记忆</p>
        </div>
      </article>
    </div>
  );
};

export default ChristmasWorkshopSummaryCard;
