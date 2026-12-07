import { forwardRef, type ButtonHTMLAttributes } from 'react';
import styles from './Button.module.css';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  selected?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button({ selected = false, className, ...props }, ref) {
    const classes = [styles.button, selected && styles.selected, className]
      .filter(Boolean)
      .join(' ');

    return <button {...props} className={classes} ref={ref} />;
  },
);
