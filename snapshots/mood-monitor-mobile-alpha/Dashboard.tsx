import React, { useState, useEffect } from 'react';
import FanSlider from './FanSlider';
import './Dashboard.css';

const dims = [
  { id: 'safety',  label: 'SAFETY',  left: 'Rockets Falling On My Head', right: 'Safe And Secure' },
  { id: 'energy',  label: 'ENERGY',  left: 'Exhausted Beyond Belief',    right: 'Ready to Run a Marathon' },
  { id: 'anxiety', label: 'ANXIETY', left: 'Buggin Out',                 right: 'Zen Calm' },
  { id: 'clarity', label: 'CLARITY', left: 'Foggy Or Scattered',         right: 'Focused Flow & Productive' },
  { id: 'hope',    label: 'HOPE',    left: 'Hopeless Despair',           right: "It's All Working Out Perfectly" },
  { id: 'sleep',   label: 'SLEEP',   left: 'Not Sleeping At All',        right: 'Sleeping Like A Baby' },
];

const Dashboard: React.FC = () => {
  const [activePanel, setActivePanel] = useState<'mood' | 'chat'>('mood');
  const [isMobile, setIsMobile] = useState(false);
  const [isLandscape, setIsLandscape] = useState(false);

  useEffect(() => {
    const check = () => {
      const mobile = window.innerWidth <= 768;
      setIsMobile(mobile);
      setIsLandscape(mobile && window.innerWidth > window.innerHeight);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const visibleDims = isLandscape ? dims.slice(0, 3) : dims;

  if (isMobile) {
    return (
      <div className="dashboard-container dashboard-container-mobile">
        <div className="mobile-top-bar">
          <span className="mobile-top-title">FULL YOU DASHBOARD</span>
          <div className="mobile-top-buttons">
            <button
              className={activePanel === 'mood' ? 'active' : ''}
              onClick={() => setActivePanel('mood')}
            >
              Mood Monitor
            </button>
            <button
              className={activePanel === 'chat' ? 'active' : ''}
              onClick={() => setActivePanel('chat')}
            >
              AI Chat
            </button>
          </div>
        </div>
        <div className="mobile-top-divider" />

        <div className="dashboard-panels-mobile">
          {activePanel === 'mood' && (
            <section className="dashboard-panel mood-monitor dashboard-panel-mobile">
              <h2 className="dashboard-panel-title-blue">HOW ARE YOU DOING TODAY?</h2>
              <div className="dashboard-sliders dashboard-sliders-mobile">
                {visibleDims.map((d, i) => (
                  <div key={d.id} className="fan-slider-container fan-slider-container-mobile">
                    <FanSlider
                      question=""
                      title={d.label}
                      leftLabel={d.left}
                      rightLabel={d.right}
                      questionId={d.id}
                      compact
                      showDivider={i < visibleDims.length - 1}
                    />
                  </div>
                ))}
              </div>
            </section>
          )}
          {activePanel === 'chat' && (
            <section className="dashboard-panel chat-assistant dashboard-panel-mobile">
              <h2 className="dashboard-panel-title-blue">AI CHAT ASSISTANT</h2>
              <div className="dashboard-chat-placeholder">
                <div className="dashboard-chat-card">
                  <p className="dashboard-chat-copy">
                    Your personal AI wellness companion — coming soon.
                  </p>
                  <button className="dashboard-chat-button" disabled>
                    Start Chat
                  </button>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container dashboard-container-desktop">
      <header className="dashboard-page-header dashboard-page-header-desktop">
        <h1 className="dashboard-page-title dashboard-page-title-desktop">FULL YOU DASHBOARD</h1>
        <hr className="dashboard-page-divider" />
      </header>

      <div className="dashboard-panels">
        <section className="dashboard-panel mood-monitor">
          <div className="dashboard-panel-header">
            <h2 className="dashboard-panel-title-centered">HOW ARE YOU DOING TODAY?</h2>
          </div>
          <div className="dashboard-sliders">
            {dims.map((d, i) => (
              <div key={d.id} className="fan-slider-container">
                <FanSlider
                  question=""
                  title={d.label}
                  leftLabel={d.left}
                  rightLabel={d.right}
                  questionId={d.id}
                  showDivider={i < dims.length - 1}
                />
              </div>
            ))}
          </div>
        </section>

        <section className="dashboard-panel chat-assistant">
          <div className="dashboard-panel-header">
            <h2>AI Chat Assistant</h2>
          </div>
          <div className="dashboard-chat-placeholder">
            <div className="dashboard-chat-card">
              <p className="dashboard-chat-copy">
                Your personal AI wellness companion — coming soon.
              </p>
              <button className="dashboard-chat-button" disabled>
                Start Chat
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default Dashboard;
