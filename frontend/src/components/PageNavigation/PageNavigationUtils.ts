export function getPageControls(
  currentPage: number,
  totalPages: number,
): Array<number | null> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, page) => page);
  }

  const visiblePages = new Set([
    0,
    totalPages - 1,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ]);
  const pages = [...visiblePages]
    .filter((page) => page >= 0 && page < totalPages)
    .sort((left, right) => left - right);

  return pages.reduce<Array<number | null>>((controls, page, index) => {
    if (index > 0 && page - pages[index - 1] > 1) {
      controls.push(null);
    }
    controls.push(page);
    return controls;
  }, []);
}
