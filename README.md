# Origin check: India to UK

Tells a small exporter whether each product meets the origin rule of the India-UK trade deal, shows the working, and names the supplier proofs that would turn a no into a yes.

> **Not checked by a customs expert yet.** The rule table was copied from the official text by software. Do not sign an origin declaration on this result alone.

Status: second version, 24 December 2026. It is a first check, not a customs ruling.

## Use it

Open [the live page](https://rajak73.github.io/origin-check/), or `dist/origin-check.html` from a clone, in a browser. It needs no server, no account and no internet. What you type stays in that browser. Clearing the browser erases it, so save a backup file.

Add products one at a time, or many from an Excel or CSV file with one row per material:

```
Product,Product code,Factory price,FOB price,Material,Material code,Cost,Made in,Supplier
Shirt,620520,620,655,Cotton fabric,520832,330,China,Mill
,,,,Embroidered panel,581092,62,India,Lucknow Works
```

Write "India proof" where you hold the supplier's proof. Add the file again when costs change: products with the same name are updated.

The product code can be the 8-digit ITC-HS code from your shipping bill; the first six digits are checked. Add the UK duty and a "Units a year" column to see the duty at stake over a year.

From the command line (Node 20 or newer, nothing to install):

```
node src/cli.js examples/embroidered-shirt.json
```

## What it checks

- The product rule for all 96 chapters in use, 268 rows, from Annex 3A of the deal.
- Change of chapter, heading or subheading, with excluded materials.
- Local value by all three methods the deal allows.
- The allowance for small amounts of foreign material.
- How retail packs, cartons, accessories and used-up materials count.
- Simple work that never gives origin, and the travel route.

If the answer is no, it tries the supplier proofs still missing for materials made in India or the UK, and lists up to three of the smallest sets that would fix it. It tries at most 12 of those materials: first the ones that break the rule, such as a material that doesn't change heading, then the costliest. With more than 12, it can miss a fix.

Across all your products, it lists the suppliers whose proof would fix the most, and writes one request to each.

## What it does not do

- It does not find the product code or the duty rate. You enter both.
- It does not cover sets, or the rule that lets a qualifying part count in full.
- It does not make the official origin declaration. That comes from DGFT Trade Connect, and the exporter signs it.
- The India-EU deal is not in yet. It was signed on 16 December 2026 and has no start date.

## Before a customer relies on it

1. A customs expert should read `src/rules-uk-india.js` against the [official table](https://assets.publishing.service.gov.uk/media/687e5e378adf4250705c96db/uk_india_ceta_annex3a_product_specific_rules_of_origin.pdf). The rows were read through a page reader, twice for chapters 1 to 27 and 39 to 97, and once for chapters 28 to 38.
2. Seven rows (7201 to 7205, 8707 and 8708) have an unclear layout in the source. The tool warns when it uses one.
3. Try it on 20 past shipments where the answer is already known.

## Work on it

`npm test` runs 33 checks. `npm run build` makes the single page again. There are no dependencies.

Other sources: [Chapter 3 of the deal](https://assets.publishing.service.gov.uk/media/687e58acae8555bab409a070/uk_india_ceta_chapter_3_rules_of_origin.pdf) and the [declaration template](https://assets.publishing.service.gov.uk/media/687e5e56791bb4d8c309a068/uk_india_ceta_annex3b_origin_declaration_template.pdf).
