import type { RefObject } from 'react';
import type { TransactionFilter } from '../../types/transaction';
import { getBalanceFilterItems } from '../BalanceOverview/balanceUtils';
import styles from './FilterTabs.module.css';

type FilterTabsProps = {
  activeFilter: TransactionFilter;
  activeFilterRef: RefObject<HTMLButtonElement>;
  disabled: boolean;
  onFilterChange: (filter: TransactionFilter) => void;
};

export function FilterTabs({
  activeFilter,
  activeFilterRef,
  disabled,
  onFilterChange,
}: FilterTabsProps) {
  const items = getBalanceFilterItems();
  // The selected filter stays focusable when a fetch closes transaction details.

  return (
    <div
      className={styles.tabs}
      role="group"
      aria-label="Transaction filters"
      onFocus={(event) => {
        const tab = event.target;
        if (!tab.matches('button:focus-visible')) return;

        const rowBounds = event.currentTarget.getBoundingClientRect();
        const tabBounds = tab.getBoundingClientRect();
        if (
          tabBounds.left < rowBounds.left ||
          tabBounds.right > rowBounds.right
        ) {
          tab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      }}
    >
      {items.map((item) => (
        <button
          key={item.value}
          className={`${styles.tab} ${activeFilter === item.value ? styles.active : ''}`}
          type="button"
          aria-pressed={activeFilter === item.value}
          ref={activeFilter === item.value ? activeFilterRef : undefined}
          disabled={disabled && activeFilter !== item.value}
          onClick={() => onFilterChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
