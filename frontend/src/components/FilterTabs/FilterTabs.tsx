import type { TransactionFilter } from '../../types/transaction';
import { getBalanceFilterItems } from '../BalanceOverview/balanceUtils';
import styles from './FilterTabs.module.css';

type FilterTabsProps = {
  activeFilter: TransactionFilter;
  disabled: boolean;
  onFilterChange: (filter: TransactionFilter) => void;
};

export function FilterTabs({
  activeFilter,
  disabled,
  onFilterChange,
}: FilterTabsProps) {
  const items = getBalanceFilterItems();

  return (
    <div className={styles.tabs}>
      {items.map((item) => (
        <button
          key={item.value}
          className={`${styles.tab} ${activeFilter === item.value ? styles.active : ''}`}
          type="button"
          aria-pressed={activeFilter === item.value}
          disabled={disabled}
          onClick={() => onFilterChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
