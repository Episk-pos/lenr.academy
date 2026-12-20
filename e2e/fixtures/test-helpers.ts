import { Page, Locator, expect } from '@playwright/test';

/**
 * Helper to wait for database to be loaded
 * The app shows a loading card while database initializes
 *
 * IMPORTANT: Only call this helper after operations that trigger a full page load!
 *
 * When to use:
 * - After `page.goto()` - full page load requires DB initialization
 * - After `page.reload()` - full page reload requires DB re-initialization
 * - After navigating to a new browser context
 *
 * When NOT to use:
 * - After `page.goBack()` / `page.goForward()` - browser history navigation preserves DB in memory
 * - After clicking sidebar links via `navigateToPage()` - client-side React Router navigation
 * - After clicking elements that trigger React Router navigation (URL changes without full page reload)
 * - Between tests in the same describe block (beforeEach already handles initial load)
 *
 * Performance impact: Each unnecessary call adds 2-5 seconds of wait time to test execution!
 */
export async function waitForDatabaseReady(page: Page, timeout = 60000) {
  // Wait for either the database to load or the metered connection warning
  await page.waitForFunction(
    () => {
      // Check if metered warning is shown
      const meteredWarning = document.querySelector('[data-testid="metered-warning"]');
      if (meteredWarning) {
        return true;
      }

      // A freshly loaded document (e.g. after goBack/goForward) has an empty
      // root until React mounts; the loading card is absent then too, so
      // require the app to have rendered before trusting its absence.
      const root = document.getElementById('root');
      if (!root || root.childElementCount === 0) {
        return false;
      }

      // Check if database loading is complete (loading card is gone)
      const loadingCard = document.querySelector('[data-testid="database-loading"]');
      return !loadingCard;
    },
    { timeout }
  );
}

/**
 * Helper to accept metered connection warning if present
 */
export async function acceptMeteredWarningIfPresent(page: Page) {
  const meteredWarning = page.locator('[data-testid="metered-warning"]');

  if (await meteredWarning.isVisible({ timeout: 1000 }).catch(() => false)) {
    await page.getByRole('button', { name: /download anyway/i }).click();
    await meteredWarning.waitFor({ state: 'hidden' });
  }
}

/**
 * Helper to clear all browser storage (localStorage, IndexedDB, cookies)
 */
export async function clearAllStorage(page: Page) {
  await page.context().clearCookies();
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  // Clear IndexedDB
  await page.evaluate(async () => {
    const dbs = await window.indexedDB.databases();
    for (const db of dbs) {
      if (db.name) {
        window.indexedDB.deleteDatabase(db.name);
      }
    }
  });
}

/**
 * Helper to set theme preference
 */
export async function setTheme(page: Page, theme: 'light' | 'dark') {
  await page.evaluate((themeValue) => {
    localStorage.setItem('theme', themeValue);
  }, theme);
}

/**
 * Helper to accept privacy consent, dismiss changelog, and set language preference
 */
export async function acceptPrivacyConsent(page: Page) {
  await page.context().addInitScript(() => {
    localStorage.setItem('lenr-analytics-consent', 'accepted');
    // Disable changelog auto-launch (tests will open it explicitly if needed)
    localStorage.setItem('lenr-changelog-disable-auto', 'true');
    // Only set language to English if not already set by setLanguagePreference
    if (!localStorage.getItem('lenr-language-preference')) {
      localStorage.setItem('lenr-language-preference', 'en');
    }
    localStorage.setItem('lenr-language-selected', 'true');
  });
}

/**
 * Helper to set language preference to avoid language selection modal in tests
 */
export async function setLanguagePreference(page: Page, language: string = 'en') {
  await page.context().addInitScript((lang) => {
    localStorage.setItem('lenr-language-preference', lang);
    localStorage.setItem('lenr-language-selected', 'true');
  }, language);
}

/**
 * Helper to dismiss language selection modal if present
 */
export async function dismissLanguageModalIfPresent(page: Page) {
  // Wait a moment for the modal to potentially appear
  await page.waitForTimeout(500);

  // Check if language modal is visible by looking for the modal title
  const modalTitle = page.getByText(/select language/i);

  if (await modalTitle.isVisible({ timeout: 2000 }).catch(() => false)) {
    // Click the cancel button or close button
    const closeButton = page.getByRole('button', { name: /close/i }).or(
      page.getByRole('button', { name: /cancel/i })
    );

    if (await closeButton.isVisible({ timeout: 1000 }).catch(() => false)) {
      await closeButton.click();
      await page.waitForTimeout(300); // Wait for modal close animation
    }
  }
}

/**
 * Helper to dismiss changelog modal if present
 */
export async function dismissChangelogIfPresent(page: Page) {
  // Wait a moment for the modal to potentially appear
  await page.waitForTimeout(500);

  const closeButton = page.getByRole('button', { name: /close/i }).first();

  if (await closeButton.isVisible({ timeout: 2000 }).catch(() => false)) {
    await closeButton.click({ force: true });
    await page.waitForTimeout(500); // Wait for modal close animation
  }
}

/**
 * Helper to set metered connection consent
 */
export async function setMeteredConsent(page: Page, consented: boolean) {
  await page.evaluate((value) => {
    if (value) {
      localStorage.setItem('lenr-metered-download-consent', 'true');
    } else {
      localStorage.removeItem('lenr-metered-download-consent');
    }
  }, consented);
}

/**
 * Helper to get periodic table element by symbol
 */
export function getPeriodicTableElement(page: Page, symbol: string) {
  return page.locator(`[data-element="${symbol}"]`);
}

/**
 * Expand the "Element Heatmap" section on a query page if it is collapsed.
 * The heatmap is collapsed by default (unless a persisted preference or a
 * pinE/pinN URL parameter expands it).
 */
export async function expandHeatmapIfCollapsed(page: Page) {
  const heatmapToggle = page.locator('button[title*="periodic table"]').first();
  await heatmapToggle.scrollIntoViewIfNeeded();
  const title = await heatmapToggle.getAttribute('title');
  if (!title?.includes('Collapse')) {
    await heatmapToggle.click();
    await page.waitForTimeout(500); // Wait for expansion animation
  }
}

/**
 * Helper to select multiple elements from periodic table
 */
export async function selectElements(page: Page, symbols: string[]) {
  for (const symbol of symbols) {
    await getPeriodicTableElement(page, symbol).click();
  }
}

/**
 * Helper to wait for query results to load
 */
export async function waitForQueryResults(page: Page) {
  // Wait for loading spinner to disappear
  await page.waitForFunction(
    () => {
      const spinner = document.querySelector('[data-testid="query-loading"]');
      return !spinner;
    },
    { timeout: 10000 }
  );
}

/**
 * Helper to wait for query results to be visible (works with both virtualized and non-virtualized rendering)
 * This replaces table-specific selectors that break with small result sets
 */
export async function waitForReactionResults(page: Page, queryType: 'fusion' | 'fission' | 'twotwo', timeout = 10000) {
  const labelMap: Record<string, string> = {
    'fusion': 'Fusion reaction results',
    'fission': 'Fission reaction results',
    'twotwo': 'Two-to-two reaction results'
  };
  const ariaLabel = labelMap[queryType];

  await page.waitForFunction(
    (label) => {
      const resultsRegion = document.querySelector(`[role="region"][aria-label="${label}"]`);
      if (!resultsRegion) return false;

      // Check if results have content (either virtualized list or direct rendering)
      const hasVirtualizedContent = resultsRegion.querySelector('[role="grid"]') !== null;
      const hasDirectContent = resultsRegion.querySelector('div[class*="grid"][class*="border-b"]') !== null;
      const hasEmptyMessage = resultsRegion.textContent?.includes('Run a query') ||
                             resultsRegion.textContent?.includes('no results') ||
                             resultsRegion.textContent?.includes('0 results');

      return hasVirtualizedContent || hasDirectContent || hasEmptyMessage;
    },
    ariaLabel,
    { timeout }
  );
}

/**
 * Helper to navigate using sidebar
 *
 * This performs client-side navigation via React Router (no full page reload).
 * The database remains loaded in memory, so NO waitForDatabaseReady() call is needed after this.
 */
export async function navigateToPage(page: Page, pageName: string) {
  // On mobile, might need to open sidebar first
  const viewport = page.viewportSize();
  if (viewport && viewport.width < 768) {
    const menuButton = page.getByRole('button', { name: /open menu/i });
    if (await menuButton.isVisible().catch(() => false)) {
      await menuButton.click();
      // Wait for sidebar animation
      await page.waitForTimeout(300);
    }
  }

  // Use exact match or more specific patterns to avoid ambiguity
  const linkSelector = page.getByRole('link', { name: new RegExp(pageName, 'i'), exact: false }).first();
  await linkSelector.click();

  // On mobile, close sidebar after navigation
  if (viewport && viewport.width < 768) {
    // Wait a bit for navigation to complete
    await page.waitForTimeout(500);
  }
}

/**
 * Helper to disable CSS animations and transitions for faster tests
 * This significantly improves test performance, especially in Firefox
 */
export async function disableAnimations(page: Page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-duration: 0.001ms !important;
        animation-delay: 0ms !important;
        transition-duration: 0.001ms !important;
        transition-delay: 0ms !important;
      }
    `
  });
}

/**
 * Helper to click on elements in mobile viewport with proper scrolling and timing
 * Handles common mobile click issues like elements outside viewport
 */
export async function clickOnMobile(page: Page, selector: ReturnType<typeof page.getByRole>) {
  // Wait for element to be visible
  await selector.waitFor({ state: 'visible', timeout: 15000 });

  // Scroll element into view
  await selector.scrollIntoViewIfNeeded();

  // Allow layout to settle after scroll
  await page.waitForTimeout(500);

  // Verify element is in viewport (optional logging)
  const box = await selector.boundingBox();
  const viewport = page.viewportSize();

  if (box && viewport) {
    // Ensure element is within viewport bounds
    if (box.y < 0 || box.y + box.height > viewport.height) {
      // Element still not fully visible, try scrolling again
      await selector.scrollIntoViewIfNeeded();
      await page.waitForTimeout(300);
    }
  }

  // Click with extended timeout
  await selector.click({ timeout: 15000 });
}

/**
 * Helper to wait for CSS opacity transition to complete and stabilize
 * More reliable than fixed timeouts, especially in WebKit on CI
 *
 * @param page - Playwright page instance
 * @param element - Element whose parent's opacity to check
 * @param expectedOpacity - Expected opacity value (0 or 1)
 * @param timeout - Maximum time to wait in milliseconds (default 3000)
 */
export async function waitForOpacityTransition(
  page: Page,
  element: Locator,
  expectedOpacity: number,
  timeout = 3000
) {
  const startTime = Date.now();
  let stableCount = 0;

  while (Date.now() - startTime < timeout) {
    const opacity = parseFloat(
      await element.evaluate(el =>
        window.getComputedStyle(el.parentElement!).opacity
      )
    );

    // Check if within 1% of expected value (tolerance for floating point)
    if (Math.abs(opacity - expectedOpacity) < 0.01) {
      stableCount++;
      if (stableCount >= 3) return; // Stable for 3 consecutive checks (150ms)
    } else {
      stableCount = 0;
    }

    await page.waitForTimeout(50);
  }

  throw new Error(`Opacity never stabilized at ${expectedOpacity} within ${timeout}ms`);
}

/**
 * Helper to verify that both element and nuclide details cards are visible when a nuclide is pinned
 * Also verifies that the element card appears before the nuclide card in DOM order
 *
 * @param page - Playwright page instance
 * @param options - Optional configuration for assertions
 */
export async function verifyBothDetailsCards(
  page: Page,
  options: { checkOrdering?: boolean } = { checkOrdering: true }
) {
  // Element details card should show periodic table info (Atomic Number, Period, Group)
  const elementCard = page.locator('text=/Periodic Table|PERIODIC TABLE/i').locator('..');
  await expect(elementCard).toBeVisible({ timeout: 5000 });

  // Nuclide details card should show nuclear properties (Mass Number, Protons, Neutrons)
  const nuclideCard = page.locator('text=/Nuclear Properties|NUCLEAR PROPERTIES/i').locator('..');
  await expect(nuclideCard).toBeVisible({ timeout: 5000 });

  // Verify ordering: element card should come before nuclide card in DOM
  if (options.checkOrdering) {
    const cards = await page.locator('.card').all();
    const elementIndex = cards.findIndex(async (card) => {
      const text = await card.textContent();
      return text?.includes('PERIODIC TABLE') || text?.includes('Periodic Table');
    });
    const nuclideIndex = cards.findIndex(async (card) => {
      const text = await card.textContent();
      return text?.includes('NUCLEAR PROPERTIES') || text?.includes('Nuclear Properties');
    });

    if (elementIndex >= 0 && nuclideIndex >= 0 && elementIndex > nuclideIndex) {
      throw new Error(`Element card (index ${elementIndex}) should appear before nuclide card (index ${nuclideIndex})`);
    }
  }
}

/**
 * "Nuclides Appearing in Results" section on the reaction query pages
 * (element chips + isotope cards for the displayed element).
 */
export function resultNuclidesSection(page: Page) {
  return page.getByTestId('result-nuclides-by-element');
}

/** Element chip in the "Nuclides Appearing in Results" section */
export function resultElementChip(page: Page, element: string) {
  return resultNuclidesSection(page).locator(`[data-testid="element-chip"][data-element="${element}"]`);
}

/** All isotope cards currently displayed in the "Nuclides Appearing in Results" section */
export function resultNuclideCards(page: Page) {
  return resultNuclidesSection(page).getByTestId('isotope-card');
}

/**
 * Isotope card for a nuclide (e.g. "Zr-94") in the results section. Cards are
 * only rendered for the displayed element, so if the card is not present this
 * clicks the element chip first (which pins that element, like the heatmap).
 */
export async function getResultNuclideCard(page: Page, nuclideId: string) {
  const section = resultNuclidesSection(page);
  await section.waitFor({ state: 'visible', timeout: 10000 });
  const card = section.locator(`[data-testid="isotope-card"][data-nuclide="${nuclideId}"]`);
  if (await card.count() === 0) {
    const element = nuclideId.split('-')[0];
    const chip = resultElementChip(page, element);
    await chip.scrollIntoViewIfNeeded();
    await chip.click();
    await card.waitFor({ state: 'visible', timeout: 5000 });
  }
  await card.scrollIntoViewIfNeeded();
  return card;
}
