// Thumbnail file name for an overview card: the nav label, lowercased and slugified.
export function overviewFileName (name) {
  return name
    .toLowerCase()
    .replaceAll('&', 'and')
    .replaceAll(/['’]/g, '')
    .replaceAll(/[^a-z0-9]+/g, '-')
    .replaceAll(/^-|-$/g, '');
}

// Cards for the /dialtone/ overview: every top-level nav item except Overview itself.
// Read from the client-side theme data, which a markdown hot update leaves intact
// (unlike page data, which is replaced by the serialized page).
export function getDialtoneOverviewCards (sidebar) {
  return (sidebar?.nav || [])
    .filter(item => item.link !== '/dialtone/')
    .map(item => ({
      title: item.text,
      shortTitle: item.text,
      description: item.description,
      status: item.status,
      thumb: true,
      fileName: overviewFileName(item.text),
      link: item.link,
    }));
}
