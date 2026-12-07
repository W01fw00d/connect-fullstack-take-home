import { getPageControls } from './PageNavigationUtils';
import styles from './PageNavigation.module.css';

type PageNavigationProps = {
  currentPage: number;
  totalPages: number;
  disabled: boolean;
  onPageChange: (page: number) => void;
  resultRange?: {
    first: number;
    last: number;
    total: number;
  };
};

export function PageNavigation({
  currentPage,
  totalPages,
  disabled,
  onPageChange,
  resultRange,
}: PageNavigationProps) {
  const pageControls = getPageControls(currentPage, totalPages);

  return (
    <div className={styles.navigationBar}>
      {resultRange && (
        <p className={styles.resultRange}>
          Showing {resultRange.first}–{resultRange.last} of {resultRange.total}{' '}
          transactions
        </p>
      )}
      {pageControls.length > 0 && (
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
      )}
    </div>
  );
}
