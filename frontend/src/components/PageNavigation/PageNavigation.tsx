import type { TransactionListResponse } from '../../types/transaction';
import { Button } from '../ui/button/Button';
import { getPageControls } from './PageNavigationUtils';
import styles from './PageNavigation.module.css';

type PageNavigationProps = {
  currentPage: number;
  totalPages: number;
  disabled: boolean;
  onPageChange: (page: number) => void;
  resultData?: TransactionListResponse;
};

export function PageNavigation({
  currentPage,
  totalPages,
  disabled,
  onPageChange,
  resultData,
}: PageNavigationProps) {
  const pageControls = getPageControls(currentPage, totalPages);
  const transactions = resultData?.transactions ?? [];
  const totalElements = resultData?.totalElements ?? transactions.length;
  const resultPage = resultData?.page ?? currentPage;
  const pageSize = resultData?.size ?? 10;
  const firstResult =
    totalElements > 0 && transactions.length > 0
      ? resultPage * pageSize + 1
      : 0;
  const lastResult = firstResult
    ? Math.min(firstResult + transactions.length - 1, totalElements)
    : 0;

  return (
    <div className={styles.navigationBar}>
      {resultData && (
        <p className={styles.resultRange}>
          Showing {firstResult}–{lastResult} of {totalElements} transactions
        </p>
      )}
      {pageControls.length > 0 && (
        <nav className={styles.pagination} aria-label="Transaction pagination">
          <Button
            type="button"
            aria-label="Previous page"
            disabled={currentPage === 0 || disabled}
            onClick={() => onPageChange(currentPage - 1)}
          >
            Previous
          </Button>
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
              <Button
                key={pageControl}
                type="button"
                selected={pageControl === currentPage}
                aria-label={`Page ${pageControl + 1}`}
                aria-current={pageControl === currentPage ? 'page' : undefined}
                disabled={disabled}
                onClick={() => onPageChange(pageControl)}
              >
                {pageControl + 1}
              </Button>
            ),
          )}
          <Button
            type="button"
            aria-label="Next page"
            disabled={currentPage >= totalPages - 1 || disabled}
            onClick={() => onPageChange(currentPage + 1)}
          >
            Next
          </Button>
        </nav>
      )}
    </div>
  );
}
