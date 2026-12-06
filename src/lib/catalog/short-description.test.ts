import { describe, expect, it } from 'vitest';
import {
  extractShortDescription,
  isPrefixOfDescription,
  isTruncatedShortDescription,
} from './short-description';

describe('short-description helpers', () => {
  it('detects legacy 200-char mid-word cutoffs while preserving clean summaries', () => {
    const full =
      'Alford Side Table is a celebration of rustic charm and sturdy craftsmanship. Expertly constructed from solid Malaysian Oak, the table features a rectangular top finished with a premium Mindy veneer that highlights the intricate, natural grain of the wood.';
    const cut200 = full.slice(0, 200); // ends with "...premium Mindy veneer th"

    expect(cut200.length).toBe(200);
    expect(isTruncatedShortDescription(cut200, full)).toBe(true);

    const fixed = extractShortDescription(full, 'en');
    expect(fixed).toBe(full);
    expect(isTruncatedShortDescription(fixed, full)).toBe(false);

    // Custom manually written short description of ~200 chars that ends cleanly is NOT flagged
    const custom200 =
      'Handcrafted Malaysian Oak side table with warm Light Tennessee Walnut finish, engineered for hospitality lounges and boutique dining interiors with durable mortise joinery and timeless proportions.';
    expect(custom200.length).toBeGreaterThanOrEqual(195);
    expect(isTruncatedShortDescription(custom200, full)).toBe(false);
  });

  it('does not split on decimal measurements such as 1.5m', () => {
    const desc =
      'Breda 1.5m TV Cabinet is a masterfully refined media solution designed to introduce a bright, airy energy to contemporary living environments. Constructed with solid Malaysian Oak legs for lasting stability and generous cable-managed compartments tailored for modern living spaces.';

    const extracted = extractShortDescription(desc, 'en');
    expect(extracted).toBe(
      'Breda 1.5m TV Cabinet is a masterfully refined media solution designed to introduce a bright, airy energy to contemporary living environments.'
    );
  });

  it('combines short first sentence with second sentence when within maxLen', () => {
    const desc =
      'Alford Side Table is a celebration of rustic charm and sturdy craftsmanship. Expertly constructed from solid Malaysian Oak, the table features a rectangular top finished with a premium Mindy veneer that highlights the intricate grain. Extra details follow here for longer product listings.';

    const extracted = extractShortDescription(desc, 'en');
    expect(extracted).toBe(
      'Alford Side Table is a celebration of rustic charm and sturdy craftsmanship. Expertly constructed from solid Malaysian Oak, the table features a rectangular top finished with a premium Mindy veneer that highlights the intricate grain.'
    );
  });

  it('handles lowercase sentence starts and HTML markup', () => {
    const htmlDesc =
      '<p>Its standout feature is the robust X-frame trestle base, which provides exceptional stability. entire piece is finished in a warm Light Tennessee Walnut, bringing cozy traditional elegance to any space.</p><p>More details on traditional mortise-and-tenon joinery and protective matte lacquer coating follow in this extended paragraph.</p>';

    const extracted = extractShortDescription(htmlDesc, 'en');
    expect(extracted).toBe(
      'Its standout feature is the robust X-frame trestle base, which provides exceptional stability. entire piece is finished in a warm Light Tennessee Walnut, bringing cozy traditional elegance to any space.'
    );
    expect(isPrefixOfDescription(extracted, htmlDesc)).toBe(true);
  });

  it('extracts Chinese sentences cleanly on CJK punctuation', () => {
    const zhDesc =
      'Alford 边几展现质朴韵味与稳固工艺。精选实木马来西亚橡木匠心打造，矩形桌面搭配优质明迪木饰面，突显自然木纹。经典X形底座提供卓越稳定性，并经过温和的浅田纳西胡桃木色涂装处理，为客厅、书房或休闲空间带来温馨雅致的传统格调、坚固耐用的结构支撑与历久弥新的居家体验。';

    const extracted = extractShortDescription(zhDesc, 'zh');
    expect(extracted).toBe(
      'Alford 边几展现质朴韵味与稳固工艺。精选实木马来西亚橡木匠心打造，矩形桌面搭配优质明迪木饰面，突显自然木纹。'
    );
  });
});
