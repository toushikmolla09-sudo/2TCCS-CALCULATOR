/* =========================================================================
   Two-Way Slab Design Calculator — IS 456:2000
   Moment coefficients: Table 26
   Deflection check:    Cl. 23.2.1 (span/depth ratio + Fig. 4 modification factor)
   Shear check:         Cl. 40 (design shear strength from Table 19,
                         enhancement factor k from Cl. 40.2.1.1)
   ========================================================================= */

const form = document.getElementById('slab-form');
const printBtn = document.getElementById('printBtn');
const printBtnTop = document.getElementById('printBtnTop');
const summary = document.getElementById('summary');
const statusPill = document.getElementById('statusPill');
const shortMomentEl = document.getElementById('shortMoment');
const longMomentEl = document.getElementById('longMoment');
const negativeMomentEl = document.getElementById('negativeMoment');
const effectiveDepthEl = document.getElementById('effectiveDepth');
const reinforcementEl = document.getElementById('reinforcementOutput');
const checksBody = document.getElementById('checksBody');
const checksOverallPill = document.getElementById('checksOverallPill');
const runChecksToggle = document.getElementById('runChecks');

/* -------------------------------------------------------------------------
   IS 456 Table 26 — Moment coefficients for rectangular panels,
   supported on four sides, spanning in two directions at right angles.
   Rows keyed by ly/lx ratio (1.0 to 2.0 in 0.1 steps), each with
   {ax_neg, ax_pos, ay_neg, ay_pos} for restrained slabs (Case 4-type panels
   below), or short-span-only coefficients for simply supported slabs (Case 1).
   ------------------------------------------------------------------------- */

const ratioSteps = [1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.75, 2.0];

// Restrained slabs — Table 26 coefficients (alpha_x-, alpha_x+, alpha_y-, alpha_y+)
// Panel types per Table 26 case numbers (IS 456:2000, Table 26):
//   1. interior             -> Interior panels
//   2. edge                 -> One short edge discontinuous
//   3. edgeLong             -> One long edge discontinuous
//   4. corner               -> Two adjacent edges discontinuous
//   5. twoShort             -> Two short edges discontinuous
//   6. twoLong              -> Two long edges discontinuous
//   7. corner3              -> Three edges discontinuous (one long edge continuous)
//   8. threeShortCont       -> Three edges discontinuous (one short edge continuous)
//   9. allDisc              -> Four edges discontinuous
const restrainedTable = {
  interior: {
    negX: [0.032, 0.037, 0.043, 0.047, 0.051, 0.053, 0.060, 0.065],
    posX: [0.024, 0.028, 0.032, 0.036, 0.039, 0.041, 0.045, 0.049],
    negY: 0.032,
    posY: 0.024
  },
  edge: { // one short edge discontinuous
    negX: [0.037, 0.043, 0.048, 0.051, 0.055, 0.057, 0.064, 0.068],
    posX: [0.028, 0.032, 0.036, 0.039, 0.041, 0.044, 0.048, 0.052],
    negY: 0.037,
    posY: 0.028
  },
  edgeLong: { // one long edge discontinuous
    negX: [0.037, 0.044, 0.052, 0.057, 0.063, 0.067, 0.077, 0.085],
    posX: [0.028, 0.033, 0.039, 0.044, 0.047, 0.051, 0.059, 0.065],
    negY: 0.037,
    posY: 0.028
  },
  corner: { // two adjacent edges discontinuous
    negX: [0.047, 0.053, 0.060, 0.065, 0.071, 0.075, 0.084, 0.091],
    posX: [0.035, 0.040, 0.045, 0.049, 0.053, 0.056, 0.063, 0.069],
    negY: 0.045,
    posY: 0.035
  },
  twoShort: { // two short edges discontinuous
    negX: [0.045, 0.049, 0.052, 0.056, 0.059, 0.060, 0.065, 0.069],
    posX: [0.035, 0.037, 0.040, 0.043, 0.044, 0.045, 0.049, 0.052],
    negY: 0.045,
    posY: 0.035
  },
  twoLong: { // two long edges discontinuous
    negX: [0.057, 0.065, 0.071, 0.076, 0.080, 0.084, 0.091, 0.097],
    posX: [0.043, 0.049, 0.053, 0.057, 0.060, 0.063, 0.069, 0.073],
    negY: 0.000,
    posY: 0.043
  },
  corner3: { // three edges discontinuous, one long edge continuous
    negX: [0.057, 0.065, 0.071, 0.076, 0.080, 0.084, 0.091, 0.097],
    posX: [0.043, 0.048, 0.053, 0.057, 0.060, 0.064, 0.069, 0.074],
    negY: 0.000,
    posY: 0.043
  },
  threeShortCont: { // three edges discontinuous, one short edge continuous
    negX: [0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000],
    posX: [0.043, 0.051, 0.059, 0.065, 0.071, 0.076, 0.087, 0.096],
    negY: 0.058,
    posY: 0.044
  },
  allDisc: { // four edges discontinuous
    negX: [0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000, 0.000],
    posX: [0.056, 0.064, 0.072, 0.079, 0.085, 0.089, 0.100, 0.109],
    negY: 0.000,
    posY: 0.056
  }
};

// Simply supported slabs, no restraint at supports (Table 26 short/long span coefficients)
const simplySupportedTable = {
  posX: [0.062, 0.074, 0.084, 0.093, 0.099, 0.104, 0.113, 0.118],
  posY: [0.062, 0.061, 0.059, 0.055, 0.051, 0.046, 0.037, 0.029]
};

function interpolate(ratio, values) {
  const r = Math.min(Math.max(ratio, 1.0), 2.0);
  for (let i = 0; i < ratioSteps.length - 1; i++) {
    const r0 = ratioSteps[i];
    const r1 = ratioSteps[i + 1];
    if (r >= r0 && r <= r1) {
      const t = (r - r0) / (r1 - r0);
      return values[i] + t * (values[i + 1] - values[i]);
    }
  }
  return values[values.length - 1];
}

function getCoefficients(position, supportType, ratio) {
  if (supportType === 'simply') {
    return {
      negX: 0,
      posX: interpolate(ratio, simplySupportedTable.posX),
      negY: 0,
      posY: interpolate(ratio, simplySupportedTable.posY)
    };
  }
  const row = restrainedTable[position];
  return {
    negX: interpolate(ratio, row.negX),
    posX: interpolate(ratio, row.posX),
    negY: row.negY,
    posY: row.posY
  };
}

/* -------------------------------------------------------------------------
   Reinforcement (Annex G / limit-state flexure, simplified for slabs)
   ------------------------------------------------------------------------- */
function designSteelArea(moment, effectiveDepth, fck, fy) {
  // Mu limited to under-reinforced range; Ast from Annex G-1.1
  const Mu = moment * 1e6; // N-mm per metre width
  const b = 1000;
  const d = effectiveDepth;
  const discriminant = 1 - (4.6 * Mu) / (fck * b * d * d);
  if (discriminant < 0) return null; // section inadequate
  const ast = (0.5 * fck * b * d / fy) * (1 - Math.sqrt(discriminant));
  return ast;
}

function suggestReinforcement(moment, effectiveDepth, fck, fy, barDia) {
  const requiredArea = designSteelArea(moment, effectiveDepth, fck, fy);
  const barArea = (Math.PI / 4) * barDia * barDia;

  if (requiredArea === null) {
    return `Section inadequate for M = ${moment.toFixed(2)} kN&middot;m/m &mdash; increase depth.`;
  }

  // Minimum reinforcement (Cl. 26.5.2.1): 0.12% of gross area for HYSD bars
  const grossDepth = effectiveDepth + 15; // approx cover to centroid allowance for min steel check
  const minArea = 0.0012 * 1000 * grossDepth;
  const astRequired = Math.max(requiredArea, minArea);

  let spacing = (1000 * barArea) / astRequired;

  // Cl. 26.3.3(b): max spacing = 3d or 300 mm, whichever is smaller (min steel dir: 5d or 450mm)
  const maxSpacing = Math.min(3 * effectiveDepth, 300);
  spacing = Math.min(spacing, maxSpacing);
  spacing = Math.max(spacing, 75);

  const roundedSpacing = Math.max(75, Math.floor(spacing / 10) * 10);
  const providedArea = (1000 / roundedSpacing) * barArea;
  const flag = astRequired > requiredArea ? ' (governed by min. steel, Cl. 26.5.2.1)' : '';

  return `${barDia} mm dia bars @ ${roundedSpacing} mm c/c<br>` +
    `A<sub>st,req</sub> &asymp; ${astRequired.toFixed(0)} mm&sup2;/m${flag}, A<sub>st,provided</sub> &asymp; ${providedArea.toFixed(0)} mm&sup2;/m`;
}

/* -------------------------------------------------------------------------
   Deflection check — Cl. 23.2.1
   Basic (L/d): 20 (simply supported), 26 (continuous) for spans <= 10 m
   Modification factor for tension steel from Fig. 4, approximated via
   the IS 456 formula fit (SP:24 / common design-office approximation):
     MF = 1 / (0.225 + 0.00322*fs - 0.625*log10(pt))   for pt in [0.15, 3.0]
   where fs = 0.58*fy*(Ast,req/Ast,prov)
   ------------------------------------------------------------------------- */
function modificationFactorTension(fs, pt) {
  const ptClamped = Math.min(Math.max(pt, 0.15), 3.0);
  const mf = 1 / (0.225 + 0.00322 * fs - 0.625 * Math.log10(ptClamped));
  return Math.min(Math.max(mf, 0.5), 2.0);
}

function runDeflectionCheck(params) {
  const { lx, effectiveDepth, astReq, astProv, fy, supportType } = params;
  const basicRatio = supportType === 'simply' ? 20 : 26;
  const pt = (100 * astProv) / (1000 * effectiveDepth);
  const fs = 0.58 * fy * (astReq / astProv);
  const mf = modificationFactorTension(fs, pt);
  const allowableRatio = basicRatio * mf;
  const actualRatio = (lx * 1000) / effectiveDepth;
  const pass = actualRatio <= allowableRatio;

  return {
    basicRatio, pt, fs, mf, allowableRatio, actualRatio, pass
  };
}

/* -------------------------------------------------------------------------
   Shear check — Cl. 40 / Table 19 / Cl. 40.2.1.1 (k enhancement)
   Vu taken as w*lx/2 (approx one-way shear at support of shorter span)
   tau_v = Vu / (b*d); tau_c from Table 19 (interpolated on pt), enhanced by k
   ------------------------------------------------------------------------- */

// IS 456 Table 19 — design shear strength tau_c (N/mm2) for M20, by pt (%)
const table19_pt = [0.15, 0.25, 0.50, 0.75, 1.00, 1.25, 1.50, 1.75, 2.00, 2.25, 2.50, 2.75, 3.00];
const table19_M20 = [0.28, 0.36, 0.48, 0.56, 0.62, 0.67, 0.72, 0.75, 0.79, 0.81, 0.82, 0.82, 0.82];

// Simplified grade correction factors relative to M20 (per Table 19 footnote ratios)
const gradeFactor = { 20: 1.00, 25: 1.05, 30: 1.09, 35: 1.12, 40: 1.14 };

function tauC(pt, fck) {
  const ptClamped = Math.min(Math.max(pt, 0.15), 3.0);
  let base = table19_M20[table19_M20.length - 1];
  for (let i = 0; i < table19_pt.length - 1; i++) {
    if (ptClamped >= table19_pt[i] && ptClamped <= table19_pt[i + 1]) {
      const t = (ptClamped - table19_pt[i]) / (table19_pt[i + 1] - table19_pt[i]);
      base = table19_M20[i] + t * (table19_M20[i + 1] - table19_M20[i]);
      break;
    }
  }
  const factor = gradeFactor[fck] || 1.0;
  return base * factor;
}

// Cl. 40.2.1.1 — enhancement factor k for solid slabs
function kFactor(overallDepth) {
  if (overallDepth >= 300) return 1.00;
  if (overallDepth <= 150) return 1.30;
  const table = [
    [300, 1.00], [275, 1.05], [250, 1.10], [225, 1.15],
    [200, 1.20], [175, 1.25], [150, 1.30]
  ];
  for (let i = 0; i < table.length - 1; i++) {
    const [d0, k0] = table[i];
    const [d1, k1] = table[i + 1];
    if (overallDepth <= d0 && overallDepth >= d1) {
      const t = (d0 - overallDepth) / (d0 - d1);
      return k0 + t * (k1 - k0);
    }
  }
  return 1.30;
}

function runShearCheck(params) {
  const { lx, totalLoad, effectiveDepth, overallDepth, astProv, fck } = params;
  const factoredLoad = 1.5 * totalLoad;
  const Vu = (factoredLoad * lx) / 2; // kN/m, approx one-way shear
  const b = 1000;
  const d = effectiveDepth;
  const tauV = (Vu * 1000) / (b * d); // N/mm2

  const pt = (100 * astProv) / (b * d);
  const k = kFactor(overallDepth);
  const tauCBase = tauC(pt, fck);
  const tauCDesign = k * tauCBase;
  const pass = tauV <= tauCDesign;

  return { factoredLoad, Vu, tauV, pt, k, tauCBase, tauCDesign, pass };
}

/* -------------------------------------------------------------------------
   Rendering helpers
   ------------------------------------------------------------------------- */
function summaryItem(label, value) {
  return `<div class="summary-item"><span class="label">${label}</span><span class="value">${value}</span></div>`;
}

function pillHTML(pass) {
  return pass ? '<span class="check-result pass"><span class="icon">&#10003;</span> PASS</span>'
              : '<span class="check-result fail"><span class="icon">&#10007;</span> FAIL</span>';
}

function renderDeflectionBlock(d) {
  return `
    <div class="check-block">
      <div class="check-header"><h4>Deflection Control &mdash; Cl. 23.2.1</h4></div>
      <div class="check-steps">
        <div class="check-step">
          <span class="step-num">1</span>
          <span class="step-text"><strong>Basic span/effective-depth ratio</strong> (Cl. 23.2.1)
            <span class="formula">L/d (basic) = ${d.basicRatio}</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">2</span>
          <span class="step-text"><strong>Percentage tension steel provided, p<sub>t</sub></strong>
            <span class="formula">p<sub>t</sub> = 100 &times; A<sub>st,prov</sub> / (b&middot;d) = ${d.pt.toFixed(3)} %</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">3</span>
          <span class="step-text"><strong>Service stress in steel, f<sub>s</sub></strong>
            <span class="formula">f<sub>s</sub> = 0.58 f<sub>y</sub> (A<sub>st,req</sub>/A<sub>st,prov</sub>) = ${d.fs.toFixed(1)} N/mm&sup2;</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">4</span>
          <span class="step-text"><strong>Modification factor, MF</strong> (Fig. 4 fit)
            <span class="formula">MF = ${d.mf.toFixed(2)}</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">5</span>
          <span class="step-text"><strong>Allowable L/d</strong>
            <span class="formula">(L/d)<sub>allow</sub> = ${d.basicRatio} &times; ${d.mf.toFixed(2)} = ${d.allowableRatio.toFixed(2)}</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">6</span>
          <span class="step-text"><strong>Actual L/d provided</strong>
            <span class="formula">(L/d)<sub>actual</sub> = l<sub>x</sub> / d = ${d.actualRatio.toFixed(2)}</span>
          </span>
        </div>
      </div>
      ${pillHTML(d.pass)}
    </div>
  `;
}

function renderShearBlock(s) {
  return `
    <div class="check-block">
      <div class="check-header"><h4>One-Way Shear Check &mdash; Cl. 40</h4></div>
      <div class="check-steps">
        <div class="check-step">
          <span class="step-num">1</span>
          <span class="step-text"><strong>Factored load</strong>
            <span class="formula">w<sub>u</sub> = 1.5 &times; w = ${s.factoredLoad.toFixed(2)} kN/m&sup2;</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">2</span>
          <span class="step-text"><strong>Design shear force</strong> (approx., one-way at short-span support)
            <span class="formula">V<sub>u</sub> = w<sub>u</sub>&middot;l<sub>x</sub> / 2 = ${s.Vu.toFixed(2)} kN/m</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">3</span>
          <span class="step-text"><strong>Nominal shear stress</strong>
            <span class="formula">&tau;<sub>v</sub> = V<sub>u</sub> / (b&middot;d) = ${s.tauV.toFixed(3)} N/mm&sup2;</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">4</span>
          <span class="step-text"><strong>Design shear strength of concrete</strong> (Table 19, p<sub>t</sub> = ${s.pt.toFixed(3)}%)
            <span class="formula">&tau;<sub>c</sub> = ${s.tauCBase.toFixed(3)} N/mm&sup2;</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">5</span>
          <span class="step-text"><strong>Slab enhancement factor</strong> (Cl. 40.2.1.1)
            <span class="formula">k = ${s.k.toFixed(2)}</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">6</span>
          <span class="step-text"><strong>Enhanced design shear strength</strong>
            <span class="formula">k&middot;&tau;<sub>c</sub> = ${s.tauCDesign.toFixed(3)} N/mm&sup2;</span>
          </span>
        </div>
        <div class="check-step">
          <span class="step-num">7</span>
          <span class="step-text"><strong>Check:</strong> &tau;<sub>v</sub> &le; k&middot;&tau;<sub>c</sub> &rarr;
            ${s.tauV.toFixed(3)} ${s.pass ? '&le;' : '&gt;'} ${s.tauCDesign.toFixed(3)} N/mm&sup2;
          </span>
        </div>
      </div>
      ${pillHTML(s.pass)}
    </div>
  `;
}

/* -------------------------------------------------------------------------
   Main calculation
   ------------------------------------------------------------------------- */
function calculate(e) {
  e.preventDefault();

  const lx = Number(document.getElementById('lx').value);
  const ly = Number(document.getElementById('ly').value);
  const dead = Number(document.getElementById('deadLoad').value);
  const live = Number(document.getElementById('liveLoad').value);
  const position = document.getElementById('position').value;
  const supportType = document.getElementById('supportType').value;
  const fck = Number(document.getElementById('fck').value);
  const fy = Number(document.getElementById('fy').value);
  const barDia = Number(document.getElementById('barDia').value);
  const cover = Number(document.getElementById('cover').value);
  
  // NEW: Fetch the provided overall depth
  const providedOverallDepth = Number(document.getElementById('providedDepth').value); 
  const doChecks = runChecksToggle.checked;

  if (ly < lx) {
    alert('Longer span (ly) must be greater than or equal to shorter span (lx).');
    return;
  }

  const ratio = ly / lx;
  const totalLoad = dead + live;
  const factoredLoad = 1.5 * totalLoad;
  const coeff = getCoefficients(position, supportType, ratio);

  // Moments (kN.m/m) — factored, using Table 26 coefficients: M = coeff * wu * lx^2
  const shortMomentPos = coeff.posX * factoredLoad * lx * lx;
  const shortMomentNeg = coeff.negX * factoredLoad * lx * lx;
  const longMomentPos = coeff.posY * factoredLoad * lx * lx;
  const longMomentNeg = coeff.negY * factoredLoad * lx * lx;

  const governingMoment = Math.max(shortMomentPos, shortMomentNeg, longMomentPos, longMomentNeg);

  // --- MODIFIED DEPTH LOGIC ---
  
  // 1. Calculate Minimum Required Effective Depth (IS 456 Limit State Flexure)
  const Ru = fy === 250 ? 0.149 : 0.138;
  const reqEffectiveDepth = Math.sqrt((governingMoment * 1e6) / (Ru * fck * 1000));

  // 2. Calculate Provided Effective Depth
  const overallDepth = providedOverallDepth;
  const effectiveDepth = overallDepth - cover - (barDia / 2);

  // 3. Determine if the provided depth is safe
  const isDepthSafe = effectiveDepth >= reqEffectiveDepth;

  // Summary UI Updates
  summary.innerHTML =
    summaryItem('Panel ratio ly/lx', ratio.toFixed(2)) +
    summaryItem('Factored load, wu', `${factoredLoad.toFixed(2)} kN/m&sup2;`) +
    summaryItem('Panel position', document.getElementById('position').selectedOptions[0].text) +
    summaryItem('Support condition', document.getElementById('supportType').selectedOptions[0].text);

  shortMomentEl.innerHTML = `+${shortMomentPos.toFixed(2)} / &minus;${shortMomentNeg.toFixed(2)} kN&middot;m/m`;
  longMomentEl.innerHTML = `+${longMomentPos.toFixed(2)} / &minus;${longMomentNeg.toFixed(2)} kN&middot;m/m`;
  negativeMomentEl.innerHTML = `${Math.max(shortMomentNeg, longMomentNeg).toFixed(2)} kN&middot;m/m`;
  
  // Generate UI status for the depth check
  let depthStatusHtml = isDepthSafe 
    ? `<span style="color:var(--ok);font-size:0.85em;font-weight:600;">✓ Safe (Req. d = ${reqEffectiveDepth.toFixed(1)} mm)</span>`
    : `<span style="color:var(--fail);font-size:0.85em;font-weight:600;">✗ Unsafe (Req. d = ${reqEffectiveDepth.toFixed(1)} mm)</span>`;

  effectiveDepthEl.innerHTML = `d<sub>prov</sub> = ${effectiveDepth.toFixed(1)} mm<br><span style="font-size:0.7em;color:var(--text-muted);font-weight:500;">D = ${overallDepth.toFixed(0)} mm</span><br>${depthStatusHtml}`;

  // Reinforcement calculation 
  // We use the raw astReq to check if the section fails entirely, otherwise we apply min steel
  const astReqShortRaw = designSteelArea(shortMomentPos, effectiveDepth, fck, fy);
  const minArea = 0.0012 * 1000 * overallDepth;
  const astReqShortGoverned = astReqShortRaw !== null ? Math.max(astReqShortRaw, minArea) : minArea;

  reinforcementEl.innerHTML =
    `<strong>Short span (M<sub>x</sub>+ = ${shortMomentPos.toFixed(2)} kN&middot;m/m):</strong><br>` +
    suggestReinforcement(shortMomentPos, effectiveDepth, fck, fy, barDia) + `<br><br>` +
    `<strong>Long span (M<sub>y</sub>+ = ${longMomentPos.toFixed(2)} kN&middot;m/m):</strong><br>` +
    suggestReinforcement(longMomentPos, effectiveDepth, fck, fy, barDia);

  // Update Top-Level Status Pill
  if (isDepthSafe) {
    statusPill.textContent = 'CALCULATED';
    statusPill.className = 'status-pill pass';
  } else {
    statusPill.textContent = 'FAIL: DEPTH';
    statusPill.className = 'status-pill fail';
  }

  // ---- Deflection & Shear checks ----
  if (doChecks) {
    const barArea = (Math.PI / 4) * barDia * barDia;
    let spacingForCheck = (1000 * barArea) / astReqShortGoverned;
    spacingForCheck = Math.min(spacingForCheck, Math.min(3 * effectiveDepth, 300));
    spacingForCheck = Math.max(75, Math.floor(spacingForCheck / 10) * 10);
    const astProvShort = (1000 / spacingForCheck) * barArea;

    const deflectionResult = runDeflectionCheck({
      lx, effectiveDepth, astReq: astReqShortGoverned, astProv: astProvShort, fy, supportType
    });

    const shearResult = runShearCheck({
      lx, totalLoad, effectiveDepth, overallDepth, astProv: astProvShort, fck
    });

    checksBody.innerHTML = renderDeflectionBlock(deflectionResult) + renderShearBlock(shearResult);

    const overallPass = deflectionResult.pass && shearResult.pass;
    checksOverallPill.textContent = overallPass ? 'ALL CHECKS PASS' : 'CHECKS FAILED';
    checksOverallPill.className = overallPass ? 'status-pill pass' : 'status-pill fail';
  } else {
    checksBody.innerHTML = `<p class="checks-disabled-note">Deflection and shear checks are turned off. Enable "Perform deflection &amp; shear check" to run the full step-by-step verification.</p>`;
    checksOverallPill.textContent = 'SKIPPED';
    checksOverallPill.className = 'status-pill';
  }
}

form.addEventListener('submit', calculate);
printBtn.addEventListener('click', () => window.print());
printBtnTop.addEventListener('click', () => window.print());
calculate({ preventDefault() {} });

/* -------------------------------------------------------------------------
   Desktop / Mobile preview toggle
   Forces a phone-width framed layout so the responsive design can be
   checked without resizing the actual browser window.
   ------------------------------------------------------------------------- */
const viewportStage = document.getElementById('viewportStage');
const viewDesktopBtn = document.getElementById('viewDesktopBtn');
const viewMobileBtn = document.getElementById('viewMobileBtn');

function setView(mode) {
  const isMobile = mode === 'mobile';
  viewportStage.classList.toggle('mobile-preview', isMobile);
  viewDesktopBtn.classList.toggle('active', !isMobile);
  viewMobileBtn.classList.toggle('active', isMobile);
  viewDesktopBtn.setAttribute('aria-pressed', String(!isMobile));
  viewMobileBtn.setAttribute('aria-pressed', String(isMobile));
}

viewDesktopBtn.addEventListener('click', () => setView('desktop'));
viewMobileBtn.addEventListener('click', () => setView('mobile'));

/* -------------------------------------------------------------------------
   Security / DevTools Deterrent
   Disables right-click and common Inspect Element keyboard shortcuts.
   ------------------------------------------------------------------------- */

// 1. Disable Right-Click (Context Menu)
document.addEventListener('contextmenu', function(event) {
  event.preventDefault();
});

// 2. Disable Keyboard Shortcuts
document.addEventListener('keydown', function(event) {
  // Prevent F12
  if (event.key === 'F12' || event.keyCode === 123) {
    event.preventDefault();
  }
  
  // Prevent Ctrl+Shift+I (Inspect) / Cmd+Opt+I (Mac)
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && (event.key === 'I' || event.key === 'i')) {
    event.preventDefault();
  }
  
  // Prevent Ctrl+Shift+J (Console) / Cmd+Opt+J (Mac)
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && (event.key === 'J' || event.key === 'j')) {
    event.preventDefault();
  }
  
  // Prevent Ctrl+Shift+C (Inspect Element selection tool) / Cmd+Opt+C (Mac)
  if ((event.ctrlKey || event.metaKey) && event.shiftKey && (event.key === 'C' || event.key === 'c')) {
    event.preventDefault();
  }
  
  // Prevent Ctrl+U (View Page Source) / Cmd+Opt+U (Mac)
  if ((event.ctrlKey || event.metaKey) && (event.key === 'U' || event.key === 'u')) {
    event.preventDefault();
  }
});
