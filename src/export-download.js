/** Delete the browser's temporary PNG even when reading/encoding it fails. */
export const consumePlannerDownload = async (download, consume) => {
  try {
    const path = await download.path();
    if (!path) throw new Error('Export download path unavailable.');
    return await consume(path);
  } finally {
    await download.delete().catch(() => {});
  }
};
