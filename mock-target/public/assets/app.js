// Signed-in app scripts: report export and API key creation.

const exportButton = document.getElementById('export-report');
if (exportButton) {
  exportButton.addEventListener('click', async () => {
    const status = document.getElementById('export-status');
    const response = await fetch('/api/reports/export', { method: 'POST' });
    const data = await response.json();
    status.textContent = response.ok ? `Export ready: ${data.file}` : `Export failed: ${data.error}`;
  });
}

const keyButton = document.getElementById('create-key');
if (keyButton) {
  keyButton.addEventListener('click', async () => {
    const status = document.getElementById('key-status');
    const response = await fetch('/api/keys', { method: 'POST' });
    const data = await response.json();
    status.textContent = response.ok ? `Key created: ${data.prefix}…` : `Could not create key: ${data.error}`;
  });
}
