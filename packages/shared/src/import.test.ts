import { describe, expect, it } from 'vitest';
import { parseSheet, readProductSheet, toCsv } from './index';

describe('sheets', () => {
  it('reads commas, tabs, semicolons, quotes and line breaks inside cells', () => {
    expect(parseSheet('\uFEFFName,Price\r\n"Saree, red","1,250"\r\n')).toEqual([['Name', 'Price'], ['Saree, red', '1,250']]);
    expect(parseSheet('Name\tNote\nSaree\t"Two\nlines ""here"""')).toEqual([['Name', 'Note'], ['Saree', 'Two\nlines "here"']]);
    expect(parseSheet('Name;Price\nSaree;500\n\n;;')).toEqual([['Name', 'Price'], ['Saree', '500']]);
  });

  it('writes files that open safely', () => {
    const csv = toCsv([['Name', 'Note', 'Total'], ['রহিম', '=HYPERLINK("x")', -5], ['A, B', null, 2]]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain(`"'=HYPERLINK(""x"")",-5`);
    expect(parseSheet(csv)[2]).toEqual(['A, B', '', '2']);
  });
});

describe('readProductSheet', () => {
  it('reads products with Bangla headings, digits and taka signs', () => {
    const { products, problems } = readProductSheet('নাম,দাম,আগের দাম,স্টক,ক্যাটাগরি\nশাড়ি,"৳১,২৫০",১৫০০,৭,পোশাক');
    expect(problems).toEqual([]);
    expect(products).toEqual([
      { name: 'শাড়ি', description: '', price: 125000, comparePrice: 150000, cost: null, stock: 7, category: 'পোশাক', variants: [] },
    ]);
  });

  it('joins rows with the same name into options', () => {
    const { products, problems } = readProductSheet('Name,Price,Option,Stock\nT-shirt,500,M,3\nt-shirt,550,XL,2\nMug,200,,');
    expect(problems).toEqual([]);
    expect(products).toHaveLength(2);
    expect(products[0]!.variants).toEqual([{ name: 'M', price: null, stock: 3 }, { name: 'XL', price: 55000, stock: 2 }]);
    expect(products[1]!.stock).toBeNull();
  });

  it('names the row of every problem and keeps the good rows', () => {
    const { products, problems } = readProductSheet('Name,Price,Old price,Stock\nSaree,abc\n,500\nMug,200,150\nPlate,300,,many\nCup,100\nCup,120\nBowl,90');
    expect(products.map((p) => p.name)).toEqual(['Cup', 'Bowl']);
    expect(problems.map((p) => p.row)).toEqual([2, 3, 4, 5, 7]);
  });

  it('asks for the two headings it needs', () => {
    expect(readProductSheet('Saree,500').problems[0]!.message).toMatch(/Name.*Price/);
    expect(readProductSheet('').products).toEqual([]);
  });
});
