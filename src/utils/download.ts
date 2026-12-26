import { DownloadGrant, SiteSettings } from '../types';

/**
 * Generates a crisp, real printable HTML stationery file on download so buyers
 * experience an authentic digital download instead of a stub.
 */
export function triggerStationeryDownload(grant: DownloadGrant, settings: SiteSettings): void {
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${grant.productTitle} — ${settings.brandName}</title>
<style>
  body { font-family: Georgia, serif; background: #FAF5F1; color: #3D3028; padding: 48px; margin: 0; }
  .sheet { max-width: 720px; margin: 0 auto; background: #FFFDFB; border: 1px solid #e5d8cf; border-radius: 20px; padding: 48px; box-shadow: 0 12px 30px rgba(61,48,40,.08); }
  .meta { font-family: system-ui, sans-serif; font-size: 12px; color: #6F625A; letter-spacing: .04em; text-transform: uppercase; }
  h1 { color: #A9543F; font-size: 36px; margin: 12px 0 8px; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 8px; margin-top: 28px; }
  .cell { border: 1px solid #e6dbd2; border-radius: 10px; min-height: 62px; padding: 8px; font-family: system-ui, sans-serif; font-size: 12px; color: #6F625A; }
  .note { margin-top: 28px; padding-top: 18px; border-top: 1px dashed #d5c7bd; font-family: system-ui, sans-serif; font-size: 13px; color: #6F625A; line-height: 1.6; }
  @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; border: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="meta">${settings.brandName} · ${settings.koreanName} · Licensed Digital Starter Sheet</div>
    <h1>${grant.productTitle}</h1>
    <p style="font-family:system-ui,sans-serif;color:#6F625A;margin:0;">${settings.tagline} · Format: ${grant.format} · Signed token: ${grant.token}</p>
    <div class="grid">
      ${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d => `<div style="font-family:system-ui,sans-serif;font-size:11px;font-weight:600;text-align:center;color:#A9543F;">${d}</div>`).join('')}
      ${Array.from({ length: 28 }, (_, i) => `<div class="cell">${i + 1}</div>`).join('')}
    </div>
    <div class="note">
      <strong>Printing Tips from ${settings.brandName}:</strong><br/>
      Use 180–220gsm warm ivory matte cardstock and select <em>Actual Size (100%)</em> in your print dialog.<br/>
      This preview sheet is a personal-use digital starter generated for your verified download grant.
      Support: ${settings.supportEmail}
    </div>
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${grant.productTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-haru.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
