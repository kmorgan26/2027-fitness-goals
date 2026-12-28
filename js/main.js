const isLeapYear = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

function dayOfYear(d) {
  return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 86400000);
}

function fmtDate(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US',
    { year: 'numeric', month: 'short', day: 'numeric' });
}

(async () => {
  let data;
  try {
    const r = await fetch('./data.json', { cache: 'no-store' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    data = await r.json();
  } catch (e) {
    document.getElementById('cards').innerHTML =
      `<div class="alert alert-danger"><i class="bi bi-exclamation-triangle me-2"></i>
       Could not load data.json — ${e.message}</div>`;
    return;
  }

  /* ── Date / year calculations ── */
  const now     = new Date();
  const doy     = dayOfYear(now);
  const days    = isLeapYear(now.getFullYear()) ? 366 : 365;
  const yearPct = +(doy / days * 100).toFixed(1);

  document.getElementById('year-pill').textContent     = now.getFullYear();
  document.getElementById('year-progress').style.width = yearPct + '%';
  document.getElementById('year-pct-label').textContent = yearPct + '% of year elapsed';
  document.getElementById('date-line').textContent =
    now.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) +
    ` \u2014 Day ${doy} of ${days}`;

  /* ── Goals: Squats ── */
  const squatDays = data.squats?.daysCompleted ?? 0;
  const squatPct  = Math.min(+(squatDays / 365 * 100).toFixed(1), 100);

  /* ── Goals: Running Miles ── */
  const miles     = +(data.running?.milesCompleted ?? 0);
  const target    = +(1000 / 365 * doy).toFixed(2);
  const runPct    = Math.min(+(miles  / 1000 * 100).toFixed(2), 100);
  const markerPct = Math.min(+(target / 1000 * 100).toFixed(2), 100);
  const delta     = +(miles - target).toFixed(1);
  const badgeCls  = delta >= 0 ? 'text-success' : 'text-danger';
  const badgeTxt  = delta >= 0 ? `+${delta} mi ahead` : `${delta} mi behind`;

  /* ── Goals: Half-Marathon ── */
  const hm     = data.halfMarathon ?? {};
  const hmDone = !!hm.completed;
  const hmDate = hm.dateAchieved ? fmtDate(hm.dateAchieved) : null;

  /* ── Stats ── */
  const lr       = data.longestRun ?? {};
  const lrMiles  = +(lr.miles ?? 0);
  const lrDate   = lr.date ? fmtDate(lr.date) : null;
  const lrPct    = Math.min(+(lrMiles / 13.1 * 100).toFixed(1), 100);

  const totalRuns = data.totalRuns ?? 0;
  const weeksGone = +(doy / 7).toFixed(1);
  const runsPerWk = weeksGone > 0 ? +(totalRuns / weeksGone).toFixed(1) : 0;

  const avgMiles  = +(data.avgMilesPerRun ?? 0);

  const ls      = data.longestStreak ?? {};
  const lsDays  = ls.days ?? 0;
  const lsStart = ls.startDate ? fmtDate(ls.startDate) : null;
  const lsEnd   = ls.endDate   ? fmtDate(ls.endDate)   : null;

  document.getElementById('cards').innerHTML = `

    <!-- ════ Goals ════ -->
    <p class="section-divider text-primary mb-3"><i class="bi bi-bullseye me-2"></i>Goals</p>
    <div class="row g-4 mb-2">

      <!-- Squats -->
      <div class="col-12 col-md-6 col-lg-4">
        <div class="bento-card p-4 h-100" style="border-top-color:#0d6efd;">
          <div class="d-flex align-items-center gap-3 mb-3">
            <span class="icon-badge bg-primary bg-opacity-15 text-primary"><i class="bi bi-person-arms-up"></i></span>
            <div>
              <div class="fw-semibold">Daily 100 Squats</div>
              <div class="text-secondary small">Every day of 2027</div>
            </div>
          </div>
          <div class="d-flex align-items-baseline gap-2 mb-1">
            <span class="kpi-hero text-primary">${squatDays}</span>
            <span class="text-secondary fs-4">/ 365</span>
          </div>
          <div class="text-secondary small mb-3">days completed</div>
          <div class="progress" style="height:6px;" role="progressbar"
               aria-valuenow="${squatDays}" aria-valuemin="0" aria-valuemax="365">
            <div class="progress-bar bg-primary" style="width:${squatPct}%;"></div>
          </div>
          <div class="text-secondary small mt-2 text-end">${squatPct}%</div>
        </div>
      </div>

      <!-- Running Miles -->
      <div class="col-12 col-md-6 col-lg-4">
        <div class="bento-card p-4 h-100" style="border-top-color:#198754;">
          <div class="d-flex align-items-center gap-3 mb-3">
            <span class="icon-badge bg-success bg-opacity-15 text-success"><i class="bi bi-person-running"></i></span>
            <div>
              <div class="fw-semibold">1,000 Running Miles</div>
              <div class="text-secondary small">Run 1,000 miles in 2027</div>
            </div>
          </div>
          <div class="d-flex align-items-baseline justify-content-between flex-wrap gap-2 mb-1">
            <div class="d-flex align-items-baseline gap-2">
              <span class="kpi-hero text-success">${miles.toFixed(1)}</span>
              <span class="text-secondary fs-5">/ 1,000 mi</span>
            </div>
            <span class="fw-semibold small ${badgeCls}">${badgeTxt}</span>
          </div>
          <div class="text-secondary small mb-3">miles logged</div>
          <div class="position-relative" style="padding-top:1.4rem;">
            <div class="position-absolute text-nowrap"
                 style="left:${markerPct}%;top:0;transform:translateX(-50%);font-size:.65rem;color:rgba(255,255,255,.55);">
              &#9660; ${target} mi
            </div>
            <div class="progress" style="height:10px;" role="progressbar"
                 aria-valuenow="${miles}" aria-valuemin="0" aria-valuemax="1000">
              <div class="progress-bar bg-success" style="width:${runPct}%;"></div>
            </div>
            <div class="position-absolute"
                 style="left:${markerPct}%;top:1.4rem;height:10px;width:2px;background:rgba(255,255,255,.7);transform:translateX(-50%);border-radius:1px;pointer-events:none;"></div>
          </div>
          <div class="text-secondary small mt-2 text-end">${runPct}% &bull; pace target: ${target} mi</div>
        </div>
      </div>

      <!-- Half-Marathon -->
      <div class="col-12 col-md-6 col-lg-4">
        <div class="bento-card p-4 h-100 ${hmDone ? 'hm-glow' : ''}" style="border-top-color:${hmDone ? '#198754' : '#6c757d'};">
          <div class="d-flex align-items-center gap-3 mb-3">
            <span class="icon-badge ${hmDone ? 'bg-success bg-opacity-15 text-success' : 'bg-secondary bg-opacity-15 text-secondary'}">
              <i class="bi bi-trophy${hmDone ? '-fill' : ''}"></i>
            </span>
            <div>
              <div class="fw-semibold">Half-Marathon</div>
              <div class="text-secondary small">Complete 13.1+ mi in one run</div>
            </div>
          </div>
          <div class="text-center py-3">
            <span class="badge px-4 py-3 fs-6 ${hmDone ? 'bg-success' : 'bg-secondary bg-opacity-25 text-secondary border border-secondary border-opacity-25'}">
              ${hmDone ? '<i class="bi bi-check-circle-fill me-2"></i>Completed' : '<i class="bi bi-clock me-2"></i>Not Yet'}
            </span>
            ${hmDate
              ? `<p class="mt-3 mb-0 small text-secondary">Achieved <strong class="text-light">${hmDate}</strong></p>`
              : ''}
          </div>
        </div>
      </div>

    </div><!-- /goals row -->

    <!-- ════ Running Stats ════ -->
    <hr class="border-secondary opacity-10 mt-4 mb-4">
    <p class="section-divider text-secondary mb-3"><i class="bi bi-bar-chart-line me-2"></i>Running Stats <span class="fw-normal normal-case text-secondary opacity-75" style="text-transform:none;letter-spacing:0;font-size:.8rem;">— year-to-date metrics</span></p>
    <div class="row g-3">

      <!-- Longest Run -->
      <div class="col-6 col-lg-3">
        <div class="stat-tile p-3 h-100">
          <div class="text-warning small mb-1"><i class="bi bi-arrows-expand-vertical me-1"></i>Longest Run</div>
          <div class="kpi-stat text-warning">${lrMiles.toFixed(2)}<span class="fs-6 text-secondary ms-1">mi</span></div>
          <div class="text-secondary small mt-1">${lrDate ? `Set ${lrDate}` : 'No runs yet'}</div>
          <div class="progress mt-2" style="height:4px;" role="progressbar"
               aria-valuenow="${lrMiles}" aria-valuemin="0" aria-valuemax="13.1">
            <div class="progress-bar bg-warning" style="width:${lrPct}%;"></div>
          </div>
          <div class="text-secondary mt-1" style="font-size:.65rem;">${lrPct}% of HM distance</div>
        </div>
      </div>

      <!-- Total Runs -->
      <div class="col-6 col-lg-3">
        <div class="stat-tile p-3 h-100">
          <div class="text-info small mb-1"><i class="bi bi-list-ol me-1"></i>Total Runs</div>
          <div class="kpi-stat text-info">${totalRuns}</div>
          <div class="text-secondary small mt-1">runs logged</div>
          <div class="text-secondary mt-2" style="font-size:.7rem;">
            ${weeksGone > 0 ? `${runsPerWk} run${runsPerWk !== 1 ? 's' : ''}/wk pace` : 'No weeks elapsed'}
          </div>
        </div>
      </div>

      <!-- Avg Miles Per Run -->
      <div class="col-6 col-lg-3">
        <div class="stat-tile p-3 h-100">
          <div class="text-danger small mb-1"><i class="bi bi-graph-up me-1"></i>Avg Per Run</div>
          <div class="kpi-stat text-danger">${avgMiles.toFixed(2)}<span class="fs-6 text-secondary ms-1">mi</span></div>
          <div class="text-secondary small mt-1">per run</div>
          <div class="text-secondary mt-2" style="font-size:.7rem;">
            ${totalRuns > 0 ? `From ${totalRuns} run${totalRuns !== 1 ? 's' : ''}` : 'No runs yet'}
          </div>
        </div>
      </div>

      <!-- Longest Streak -->
      <div class="col-6 col-lg-3">
        <div class="stat-tile p-3 h-100">
          <div class="text-primary small mb-1"><i class="bi bi-fire me-1"></i>Longest Streak</div>
          <div class="kpi-stat text-primary">${lsDays}<span class="fs-6 text-secondary ms-1">day${lsDays !== 1 ? 's' : ''}</span></div>
          <div class="text-secondary small mt-1">consecutive days</div>
          <div class="text-secondary mt-2" style="font-size:.7rem;">
            ${lsStart && lsEnd ? `${lsStart} – ${lsEnd}` : 'No streak yet'}
          </div>
        </div>
      </div>

    </div><!-- /stats row -->`;
})();
