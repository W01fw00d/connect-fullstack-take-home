import styles from './PageNavigation.module.css';

type PageNavigationProps = {
  currentPage: number;
  totalPages: number;
  disabled: boolean;
  onPageChange: (page: number) => void;
};

export function PageNavigation({
  currentPage,
  totalPages,
  disabled,
  onPageChange,
}: PageNavigationProps) {
  const pageControls = getPageControls(currentPage, totalPages);

  if (pageControls.length === 0) return null;

  return (
    <nav className={styles.pagination} aria-label="Transaction pagination">
      <button
        type="button"
        className={styles.pageButton}
        aria-label="Previous page"
        disabled={currentPage === 0 || disabled}
        onClick={() => onPageChange(currentPage - 1)}
      >
        Previous
      </button>
      {pageControls.map((pageControl, index) =>
        pageControl === null ? (
          <span
            key={`ellipsis-${index}`}
            className={styles.ellipsis}
            aria-hidden="true"
          >
            ...
          </span>
        ) : (
          <button
            key={pageControl}
            type="button"
            className={styles.pageButton}
            aria-label={`Page ${pageControl + 1}`}
            aria-current={pageControl === currentPage ? 'page' : undefined}
            disabled={disabled}
            onClick={() => onPageChange(pageControl)}
          >
            {pageControl + 1}
          </button>
        ),
      )}
      <button
        type="button"
        className={styles.pageButton}
        aria-label="Next page"
        disabled={currentPage >= totalPages - 1 || disabled}
        onClick={() => onPageChange(currentPage + 1)}
      >
        Next
      </button>
    </nav>
  );
}

function getPageControls(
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
