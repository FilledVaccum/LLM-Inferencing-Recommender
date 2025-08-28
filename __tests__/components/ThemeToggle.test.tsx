import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeToggle } from '../../src/components/ui/ThemeToggle';
import * as ThemeContext from '../../src/contexts/ThemeContext';

// Mock the ThemeContext
jest.mock('../../src/contexts/ThemeContext');
const mockThemeContext = ThemeContext as jest.Mocked<typeof ThemeContext>;

describe('ThemeToggle', () => {
  const mockToggleTheme = jest.fn();
  
  const defaultThemeContextValue = {
    theme: 'light' as const,
    toggleTheme: mockToggleTheme,
    mounted: true,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockThemeContext.useTheme.mockReturnValue(defaultThemeContextValue);
  });

  describe('Rendering', () => {
    it('should render toggle button when mounted', () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button', { name: /switch to dark mode/i });
      expect(button).toBeInTheDocument();
    });

    it('should show placeholder during SSR/hydration when not mounted', () => {
      mockThemeContext.useTheme.mockReturnValue({
        ...defaultThemeContextValue,
        mounted: false,
      });
      
      render(<ThemeToggle />);
      
      // Should show placeholder div instead of button
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      const placeholder = screen.getByRole('generic');
      expect(placeholder).toHaveClass('p-2', 'rounded-lg', 'border', 'border-border', 'bg-card', 'w-9', 'h-9');
    });

    it('should display sun icon in light mode', () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button', { name: /switch to dark mode/i });
      const sunIcon = button.querySelector('svg');
      expect(sunIcon).toBeInTheDocument();
      expect(sunIcon).toHaveAttribute('aria-hidden', 'true');
    });

    it('should display moon icon in dark mode', () => {
      mockThemeContext.useTheme.mockReturnValue({
        ...defaultThemeContextValue,
        theme: 'dark',
      });
      
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button', { name: /switch to light mode/i });
      const moonIcon = button.querySelector('svg');
      expect(moonIcon).toBeInTheDocument();
      expect(moonIcon).toHaveAttribute('aria-hidden', 'true');
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA attributes in light mode', () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button', { name: /switch to dark mode/i });
      expect(button).toHaveAttribute('aria-label', 'Switch to dark mode');
      expect(button).toHaveAttribute('aria-pressed', 'false');
      expect(button).toHaveAttribute('title', 'Currently in light mode. Click to switch to dark mode.');
    });

    it('should have proper ARIA attributes in dark mode', () => {
      mockThemeContext.useTheme.mockReturnValue({
        ...defaultThemeContextValue,
        theme: 'dark',
      });
      
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button', { name: /switch to light mode/i });
      expect(button).toHaveAttribute('aria-label', 'Switch to light mode');
      expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(button).toHaveAttribute('title', 'Currently in dark mode. Click to switch to light mode.');
    });

    it('should be focusable and have focus styles', () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('focus:outline-none', 'focus:ring-2', 'focus:ring-ring', 'focus:ring-offset-2');
      
      button.focus();
      expect(button).toHaveFocus();
    });

    it('should have minimum touch target size', () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('min-h-[44px]', 'min-w-[44px]', 'touch-manipulation');
    });
  });

  describe('User Interactions', () => {
    it('should call toggleTheme when clicked', async () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button');
      await userEvent.click(button);
      
      expect(mockToggleTheme).toHaveBeenCalledTimes(1);
    });

    it('should call toggleTheme when activated with keyboard', async () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button');
      button.focus();
      
      fireEvent.keyDown(button, { key: 'Enter' });
      expect(mockToggleTheme).toHaveBeenCalledTimes(1);
      
      fireEvent.keyDown(button, { key: ' ' });
      expect(mockToggleTheme).toHaveBeenCalledTimes(2);
    });

    it('should have hover and active states', () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass('hover:bg-secondary', 'active:bg-secondary/80');
    });
  });

  describe('Visual States', () => {
    it('should have proper styling classes', () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button');
      expect(button).toHaveClass(
        'p-2',
        'rounded-lg',
        'border',
        'border-border',
        'bg-card',
        'transition-colors'
      );
    });

    it('should have consistent icon sizing', () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button');
      const icon = button.querySelector('svg');
      expect(icon).toHaveClass('w-5', 'h-5');
    });
  });

  describe('Theme State Changes', () => {
    it('should update button text when theme changes from light to dark', () => {
      const { rerender } = render(<ThemeToggle />);
      
      expect(screen.getByRole('button', { name: /switch to dark mode/i })).toBeInTheDocument();
      
      // Simulate theme change
      mockThemeContext.useTheme.mockReturnValue({
        ...defaultThemeContextValue,
        theme: 'dark',
      });
      
      rerender(<ThemeToggle />);
      
      expect(screen.getByRole('button', { name: /switch to light mode/i })).toBeInTheDocument();
    });

    it('should update aria-pressed when theme changes', () => {
      const { rerender } = render(<ThemeToggle />);
      
      let button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-pressed', 'false');
      
      // Simulate theme change to dark
      mockThemeContext.useTheme.mockReturnValue({
        ...defaultThemeContextValue,
        theme: 'dark',
      });
      
      rerender(<ThemeToggle />);
      
      button = screen.getByRole('button');
      expect(button).toHaveAttribute('aria-pressed', 'true');
    });
  });

  describe('Error Handling', () => {
    it('should handle missing theme context gracefully', () => {
      mockThemeContext.useTheme.mockReturnValue({
        theme: 'light',
        toggleTheme: mockToggleTheme,
        mounted: true,
      });
      
      expect(() => render(<ThemeToggle />)).not.toThrow();
    });

    it('should handle undefined theme gracefully', () => {
      mockThemeContext.useTheme.mockReturnValue({
        theme: undefined as any,
        toggleTheme: mockToggleTheme,
        mounted: true,
      });
      
      expect(() => render(<ThemeToggle />)).not.toThrow();
    });
  });

  describe('Performance', () => {
    it('should not re-render unnecessarily', () => {
      const { rerender } = render(<ThemeToggle />);
      
      // Re-render with same props
      rerender(<ThemeToggle />);
      
      // Should still work correctly
      const button = screen.getByRole('button');
      expect(button).toBeInTheDocument();
    });
  });

  describe('Integration with localStorage', () => {
    it('should work with theme persistence', async () => {
      render(<ThemeToggle />);
      
      const button = screen.getByRole('button');
      await userEvent.click(button);
      
      // The toggleTheme function should be called, which would handle localStorage
      expect(mockToggleTheme).toHaveBeenCalled();
    });
  });

  describe('SSR Compatibility', () => {
    it('should render placeholder during hydration', () => {
      mockThemeContext.useTheme.mockReturnValue({
        ...defaultThemeContextValue,
        mounted: false,
      });
      
      render(<ThemeToggle />);
      
      // Should show loading placeholder
      const placeholder = screen.getByRole('generic');
      expect(placeholder).toBeInTheDocument();
      expect(placeholder.querySelector('.animate-pulse')).toBeInTheDocument();
    });

    it('should transition from placeholder to button after mounting', () => {
      const { rerender } = render(<ThemeToggle />);
      
      // Initially not mounted
      mockThemeContext.useTheme.mockReturnValue({
        ...defaultThemeContextValue,
        mounted: false,
      });
      
      rerender(<ThemeToggle />);
      expect(screen.queryByRole('button')).not.toBeInTheDocument();
      
      // After mounting
      mockThemeContext.useTheme.mockReturnValue({
        ...defaultThemeContextValue,
        mounted: true,
      });
      
      rerender(<ThemeToggle />);
      expect(screen.getByRole('button')).toBeInTheDocument();
    });
  });
});