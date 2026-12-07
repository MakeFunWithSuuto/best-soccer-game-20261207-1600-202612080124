// Interactive title setup, pause screen, and broadcast Full-Time Match Summary / Cup Report overlay.
import { CLUBS, STADIUMS } from './clubs.js';
import { MATCH_RULES, TEAM_SIZES } from './config.js';
import { getManOfTheMatch, TACTICAL_DRILLS } from './matchRules.js';

export function renderTitleOverlay(container, config, handlers) {
  container.classList.remove('hidden');

  const homeCards = CLUBS.map((c) => `
    <button class="club-btn ${config.homeClubId === c.id ? 'selected' : ''}" data-home="${c.id}">
      <span class="club-swatch-row">
        <span class="club-swatch" style="background:${c.primary};border-color:${c.secondary}"></span>
        <span class="club-code">${c.code}</span>
      </span>
      <span class="club-name">${c.name}</span>
    </button>
  `).join('');

  const awayCards = CLUBS.map((c) => `
    <button class="club-btn ${config.awayClubId === c.id ? 'selected' : ''}" data-away="${c.id}">
      <span class="club-swatch-row">
        <span class="club-swatch" style="background:${c.primary};border-color:${c.secondary}"></span>
        <span class="club-code">${c.code}</span>
      </span>
      <span class="club-name">${c.name}</span>
    </button>
  `).join('');

  const stadiumBtns = STADIUMS.map((s) => `
    <button class="opt-btn ${config.stadiumId === s.id ? 'selected' : ''}" data-stadium="${s.id}">${s.label}</button>
  `).join('');

  const diffBtns = Object.values(MATCH_RULES.difficulties).map((d) => `
    <button class="opt-btn ${config.difficulty === d.id ? 'selected' : ''}" data-diff="${d.id}">${d.label}</button>
  `).join('');

  const lenBtns = MATCH_RULES.lengthOptions.map((l) => `
    <button class="opt-btn ${config.realDuration === l.seconds ? 'selected' : ''}" data-len="${l.seconds}">${l.label}</button>
  `).join('');

  const sizeBtns = TEAM_SIZES.map((sz) => `
    <button class="opt-btn ${config.teamSize === sz.id ? 'selected' : ''}" data-size="${sz.id}">${sz.label}</button>
  `).join('');

  container.innerHTML = `
    <div class="overlay-card">
      <div class="title-banner">
        <div class="title-mark">
          <h1>CHALKLINE XI</h1>
          <p>First-Touch Tempo, Pressing Traps &amp; Rising Floodlight Volleys</p>
        </div>
        <div class="hook-strip">
          <span class="hook-pill">8 Original Clubs</span>
          <span class="hook-pill">4 Floodlit Grounds</span>
          <span class="hook-pill">3D Rising Shots</span>
          <span class="hook-pill">Cup + 6 Tactical Drills</span>
        </div>
      </div>

      <div class="setup-grid">
        <div class="setup-section">
          <h2>Home Club (You)</h2>
          <div class="club-row">${homeCards}</div>
          <h2>Away Opponent</h2>
          <div class="club-row">${awayCards}</div>
        </div>

        <div class="setup-section">
          <h2>Stadium &amp; Conditions</h2>
          <div class="option-row">${stadiumBtns}</div>

          <h2>Match Format &amp; AI Level</h2>
          <div class="option-row">${sizeBtns} ${lenBtns} ${diffBtns}</div>

          <div class="controls-box">
            <strong>Controls (Keyboard + Mouse):</strong><br />
            <strong>WASD / Arrows</strong> Move &nbsp;•&nbsp; <strong>Shift</strong> Sprint (uses stamina)<br />
            <strong>Left-Click Tap / J</strong> Crisp Pass (hit inside gold ring for <strong>Tempo Chain</strong>)<br />
            <strong>Hold Left-Click / Space</strong> Charge <strong>Rising Shot</strong> aimed at mouse<br />
            <strong>Right-Click / E</strong> Lofted Through-Ball (offense) or <strong>Pressing Trap</strong> (defense)<br />
            <strong>1 / 2 / 3</strong> Switch Shape (Press / Balanced / Low Block) &nbsp;•&nbsp; <strong>Q</strong> Switch &nbsp;•&nbsp; <strong>R</strong> Replay
          </div>
        </div>
      </div>

      <div class="action-bar">
        <div class="btn-group">
          <button id="btn-kickoff" class="btn-primary">Kick Off Match</button>
          <button id="btn-cup" class="btn-secondary">Floodlight Cup (3 Rounds)</button>
          <button id="btn-drills" class="btn-secondary">Tactical Drills (6)</button>
          <button id="btn-versus" class="btn-secondary">2P Local Versus</button>
        </div>
        <span style="font-size:12px;color:#9eb0bd;">Shape moves to recover stamina &amp; power rising volleys</span>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-home]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.homeClubId = btn.dataset.home;
      if (config.awayClubId === config.homeClubId) {
        config.awayClubId = CLUBS.find((c) => c.id !== config.homeClubId).id;
      }
      renderTitleOverlay(container, config, handlers);
    });
  });
  container.querySelectorAll('[data-away]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.awayClubId = btn.dataset.away;
      if (config.homeClubId === config.awayClubId) {
        config.homeClubId = CLUBS.find((c) => c.id !== config.awayClubId).id;
      }
      renderTitleOverlay(container, config, handlers);
    });
  });
  container.querySelectorAll('[data-stadium]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.stadiumId = btn.dataset.stadium;
      renderTitleOverlay(container, config, handlers);
    });
  });
  container.querySelectorAll('[data-diff]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.difficulty = btn.dataset.diff;
      renderTitleOverlay(container, config, handlers);
    });
  });
  container.querySelectorAll('[data-len]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.realDuration = Number(btn.dataset.len);
      renderTitleOverlay(container, config, handlers);
    });
  });
  container.querySelectorAll('[data-size]').forEach((btn) => {
    btn.addEventListener('click', () => {
      config.teamSize = Number(btn.dataset.size);
      renderTitleOverlay(container, config, handlers);
    });
  });

  container.querySelector('#btn-kickoff')?.addEventListener('click', () => handlers.onStart('quick'));
  container.querySelector('#btn-cup')?.addEventListener('click', () => handlers.onStart('cup'));
  container.querySelector('#btn-drills')?.addEventListener('click', () => handlers.onStart('drill'));
  container.querySelector('#btn-versus')?.addEventListener('click', () => handlers.onStart('versus'));
}

export function renderFullTimeOverlay(container, match, tempo, players, handlers) {
  container.classList.remove('hidden');
  const st = match.stats;
  const totalPoss = Math.max(0.1, st.homePossessionSec + st.awayPossessionSec);
  const homePoss = Math.round((st.homePossessionSec / totalPoss) * 100);
  const awayPoss = 100 - homePoss;
  const homeAcc = st.homePassesAttempted > 0 ? Math.round((st.homePassesCompleted / st.homePassesAttempted) * 100) : 0;
  const awayAcc = st.awayPassesAttempted > 0 ? Math.round((st.awayPassesCompleted / st.awayPassesAttempted) * 100) : 0;
  const motm = getManOfTheMatch(players, match);

  const homeGoalsHtml = match.goalLog
    .filter((g) => g.team === 'home')
    .map((g) => `<span>${g.minute}' ${g.scorerName}${g.speedKmh ? ` (${g.speedKmh} km/h)` : ''}</span>`)
    .join(' &nbsp;•&nbsp; ') || '<span>No goals</span>';

  const awayGoalsHtml = match.goalLog
    .filter((g) => g.team === 'away')
    .map((g) => `<span>${g.minute}' ${g.scorerName}${g.speedKmh ? ` (${g.speedKmh} km/h)` : ''}</span>`)
    .join(' &nbsp;•&nbsp; ') || '<span>No goals</span>';

  const homeWon = match.homeScore > match.awayScore;
  const draw = match.homeScore === match.awayScore;
  const headline = homeWon
    ? `${match.homeClub.name} Victory`
    : draw
      ? 'Honours Even at Full Time'
      : `${match.awayClub.name} Take the Points`;

  let cupBanner = '';
  let nextCupBtn = '';
  if (match.mode === 'cup' && match.cup) {
    const round = match.cup.rounds[match.cup.roundIndex];
    if (homeWon) {
      if (match.cup.roundIndex >= match.cup.rounds.length - 1) {
        cupBanner = `<span class="hook-pill">FLOODLIGHT CUP CHAMPIONS!</span>`;
      } else {
        cupBanner = `<span class="hook-pill">Advanced from ${round.stage}</span>`;
        nextCupBtn = `<button id="btn-next-cup" class="btn-primary">Next Round: ${match.cup.rounds[match.cup.roundIndex + 1].stage}</button>`;
      }
    } else {
      cupBanner = `<span class="hook-pill">${round.stage} — Replay Required</span>`;
    }
  }

  container.innerHTML = `
    <div class="overlay-card" style="max-width:700px;background:rgba(10,18,25,0.88);padding:20px 26px;">
      <div class="title-banner" style="padding-bottom:12px;">
        <div class="title-mark">
          <h1 style="font-size:30px;">FULL TIME — 90:00 +${match.stoppageMinutes}'</h1>
          <p>${match.stadium.name} &nbsp;•&nbsp; ${headline}</p>
        </div>
        <div class="hook-strip">
          ${cupBanner || `<span class="hook-pill">MOTM: ${motm ? `${motm.num} ${motm.name}` : match.homeClub.roster[5].name}</span>`}
        </div>
      </div>

      <div class="score-hero" style="margin:10px 0 6px;">
        <div class="score-team" style="font-size:21px;">
          <span class="club-swatch" style="width:20px;height:20px;background:${match.homeClub.primary};border-color:${match.homeClub.secondary}"></span>
          <span>${match.homeClub.name}</span>
        </div>
        <div class="score-num" style="font-size:52px;">${match.homeScore} - ${match.awayScore}</div>
        <div class="score-team" style="font-size:21px;">
          <span>${match.awayClub.name}</span>
          <span class="club-swatch" style="width:20px;height:20px;background:${match.awayClub.primary};border-color:${match.awayClub.secondary}"></span>
        </div>
      </div>

      <div class="goal-timeline">
        <div>${homeGoalsHtml}</div>
        <div style="text-align:right;">${awayGoalsHtml}</div>
      </div>

      <table class="stats-table" style="margin-top:10px;">
        <tr><td class="stat-home">${homePoss}%</td><td class="stat-label">Possession</td><td class="stat-away">${awayPoss}%</td></tr>
        <tr><td class="stat-home">${st.homeShots} (${st.homeOnTarget})</td><td class="stat-label">Shots (On Target)</td><td class="stat-away">${st.awayShots} (${st.awayOnTarget})</td></tr>
        <tr><td class="stat-home">${st.homeXg.toFixed(2)}</td><td class="stat-label">Expected Goals (xG)</td><td class="stat-away">${st.awayXg.toFixed(2)}</td></tr>
        <tr><td class="stat-home">${homeAcc}%</td><td class="stat-label">Pass Accuracy</td><td class="stat-away">${awayAcc}%</td></tr>
        <tr><td class="stat-home">${st.homePressTurnovers}  •  ${tempo.bestHomeChain}x</td><td class="stat-label">Press Turnovers  •  Best Tempo Chain</td><td class="stat-away">${st.awayPressTurnovers}  •  ${tempo.bestAwayChain}x</td></tr>
      </table>

      <div class="action-bar" style="margin-top:14px;padding-top:12px;">
        <div class="btn-group" style="flex-wrap:nowrap;">
          ${nextCupBtn || '<button id="btn-rematch" class="btn-primary">Play Rematch</button>'}
          <button id="btn-switch-drill" class="btn-secondary">Tactical Drills (${TACTICAL_DRILLS.length})</button>
          <button id="btn-title" class="btn-secondary">Clubs &amp; Stadiums</button>
        </div>
        <span style="font-size:11.5px;color:#9eb0bd;">R = Instant Replay</span>
      </div>
    </div>
  `;

  container.querySelector('#btn-rematch')?.addEventListener('click', () => handlers.onRematch());
  container.querySelector('#btn-next-cup')?.addEventListener('click', () => handlers.onNextCupRound());
  container.querySelector('#btn-switch-drill')?.addEventListener('click', () => handlers.onStart('drill'));
  container.querySelector('#btn-title')?.addEventListener('click', () => handlers.onBackToTitle());
}

export function renderPauseOverlay(container, match, handlers) {
  container.classList.remove('hidden');
  container.innerHTML = `
    <div class="overlay-card" style="max-width:480px;">
      <div class="title-banner">
        <div class="title-mark">
          <h1 style="font-size:26px;">MATCH PAUSED</h1>
          <p>${match.homeClub.name} ${match.homeScore} - ${match.awayScore} ${match.awayClub.name}</p>
        </div>
      </div>
      <div class="action-bar" style="border-top:none;margin-top:10px;">
        <div class="btn-group">
          <button id="btn-resume" class="btn-primary">Resume Match</button>
          <button id="btn-restart" class="btn-secondary">Restart</button>
          <button id="btn-menu" class="btn-secondary">Club Select</button>
        </div>
      </div>
    </div>
  `;
  container.querySelector('#btn-resume')?.addEventListener('click', () => handlers.onResume());
  container.querySelector('#btn-restart')?.addEventListener('click', () => handlers.onRematch());
  container.querySelector('#btn-menu')?.addEventListener('click', () => handlers.onBackToTitle());
}

export function hideOverlay(container) {
  container.classList.add('hidden');
  container.innerHTML = '';
}
