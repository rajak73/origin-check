// India-UK CETA, Annex 3A (product specific rules of origin), HS 2022.
// Source: https://assets.publishing.service.gov.uk/media/687e5e378adf4250705c96db/uk_india_ceta_annex3a_product_specific_rules_of_origin.pdf
// Read on 24 Dec 2026 through a page reader, twice, and compared. Check a row against the PDF before relying on it.
//
// One row per line: code | flags | description | rule | variant label (optional)
//   flags: x = "ex" (rows for narrower codes take over), ? = layout unclear in the source, needs a check by a person
//   rule:  + means and, / means or
//   WO CC CTH CTSH STD Q(ex-works build-down, FOB build-down, build-up) MELT ELECTRO REACTION BLEND MIX
//   CTH-1805 means materials from 1805 may not be used to meet the change
//   LIM(10,11;30) means non-originating chapter 10 and 11 materials stay within 30% of value or net weight
const TEXT = `
01||Live animals|WO
02||Meat and edible meat offal|WO
03||Fish and shellfish|WO
04||Dairy, eggs, honey|WO
05||Other products of animal origin|WO
06||Live plants and cut flowers|WO
07||Vegetables|WO
08|x|Fruit and nuts|WO
0812||Fruit and nuts, provisionally preserved|CTH
0813||Dried fruit and mixtures of nuts or dried fruits|CTH
09|x|Coffee, tea and spices|WO
090112||Coffee, not roasted, decaffeinated|CTSH
090121||Coffee, roasted, not decaffeinated|CTSH
090122||Coffee, roasted, decaffeinated|CTSH
090190||Coffee husks, skins and substitutes|CTSH
090210||Green tea, packs up to 3 kg|CTSH/BLEND
090220||Green tea, packs over 3 kg|CC/BLEND
090230||Black tea, packs up to 3 kg|CTSH/BLEND
090240||Black tea, packs over 3 kg|CC/BLEND
10||Cereals|WO
11|x|Milling products, malt, starches|WO
1101||Wheat or meslin flour|CC
1102||Other cereal flours|CC
110319||Groats and meal of other cereals|CC
110320|x|Pellets|CC|Pellets of oats
110320|x|Pellets|WO|Other pellets
110412||Rolled or flaked oats|CC
110422||Other worked oats|CC
1107||Malt|CC
12||Oil seeds, medicinal plants, fodder|WO
13||Gums, resins and plant extracts|CC
14||Plaiting materials and other vegetable products|WO
15|x|Fats and oils|CTH+STD
1505||Wool grease and lanolin|CC
151211||Sunflower or safflower oil, crude|CC
151219||Sunflower or safflower oil, other|CC
151221||Cotton-seed oil, crude|CC
151229||Cotton-seed oil, other|CC
151411||Low erucic acid rape oil, crude|CC
151419||Low erucic acid rape oil, other|CTSH
151491||Other rape or mustard oil, crude|CC
151499||Other rape or mustard oil, other|CTSH
1515||Other fixed vegetable fats and oils|CC
1516||Hydrogenated or re-esterified fats and oils|CC
1518||Boiled, oxidised or otherwise modified fats and oils|CC
1520||Crude glycerol|CC
1521||Vegetable waxes and beeswax|CTH
16||Prepared meat, fish or insects|CC
17|x|Sugars and sugar confectionery|CC
1702||Other sugars, syrups, caramel|CTH
1704||Sugar confectionery without cocoa|CTH
18|x|Cocoa and cocoa preparations|WO
1806|x|Chocolate and food with cocoa|CTH-1805
180690||Other chocolate and food with cocoa|CTH
19|x|Preparations of cereals, flour or milk|CC+LIM(10,11;30)
1901||Malt extract and food preparations of flour|CC
1904||Puffed or roasted cereals, prepared cereals|CC+LIM(10,11;60)
1905||Bread, pastry, cakes, biscuits|CTH
20||Prepared vegetables, fruit and nuts|CTH+STD
21|x|Miscellaneous food preparations|CC-04
210310||Soya sauce|CTH
210320||Tomato ketchup and tomato sauces|CTSH
210330||Mustard flour and prepared mustard|CTH
210390||Other sauces and mixed seasonings|CTSH
2104||Soups and broths|CTSH
2105||Ice cream|CTH
2106||Other food preparations|CTH
22|x|Beverages, spirits and vinegar|CC
2203||Beer|CC-1901
2204||Wine|CC-2009
2205||Vermouth and flavoured wine|CC-2009
2206||Cider, mead and other fermented drinks|CC-0409
2208|x|Spirits|CTH+STD
220830||Whiskies|CTH
220850|x|Gin and Geneva|CTH|Gin in containers of 2 litres or less
220850|x|Gin and Geneva|CTH+STD|Other
23|x|Food industry residues and animal feed|CC
2305||Ground-nut oil-cake|CTH+STD
2306||Other vegetable oil-cake|CTH+STD
2307||Wine lees|CTH+STD
2308||Vegetable waste for animal feed|CTH+STD
2309||Animal feed preparations|CTH
24|x|Tobacco products|CTH
2401||Unmanufactured tobacco|WO
25||Salt, stone, lime and cement|CTSH+STD
26||Ores, slag and ash|CTSH+STD
27||Mineral fuels and oils|CTSH
28||Inorganic chemicals|CTSH/STD/REACTION
29||Organic chemicals|CTSH/STD/REACTION
30||Medicines and pharmaceutical products|CTSH/STD/REACTION
31|x|Fertilisers|CTSH/REACTION
3105||Mixed fertilisers|CTH/REACTION
32||Dyes, pigments, paints and inks|CTSH/STD/REACTION
33||Essential oils, perfumes and cosmetics|CTH/REACTION/MIX
34||Soap, detergents, waxes and candles|CTH/REACTION
35||Proteins, modified starches, glues and enzymes|CTSH/REACTION
36||Explosives, matches and fireworks|CTH/REACTION
37||Photographic goods|CTH-3701-3702-3703/REACTION
38||Miscellaneous chemical products|CTSH/REACTION
39|x|Plastics and plastic articles|CTSH/REACTION
3915||Plastic waste and scrap|WO/REACTION
40|x|Rubber and rubber articles|CTH/STD
4001||Natural rubber|WO
4012||Retreaded or used tyres, solid tyres, flaps|CTSH+STD
4014||Hygienic or pharmaceutical rubber articles|CTSH+STD
4015||Rubber gloves and clothing|CTSH+STD
41||Raw hides, skins and leather|CTSH+STD
42||Leather goods, bags and wallets|CTH+STD
43||Furskins and articles|CTH+STD
44||Wood and wood articles|CTSH+STD
45||Cork and cork articles|CTH+STD
46||Basketware and plaited articles|CTSH+STD
47||Pulp and waste paper|CTSH+STD
48||Paper and paperboard articles|CTSH+STD
49||Printed books and pictures|CTSH+STD
50||Silk|CTH+STD
51||Wool and animal hair fabric|CTH+STD
52||Cotton yarn and fabric|CTH+STD
53||Other vegetable fibres, jute, linen|CTH+STD
54||Man-made filaments|CTH+STD
55||Man-made staple fibres|CTH+STD
56||Wadding, nonwovens, cordage|CTH+STD
57||Carpets and floor coverings|CTH+STD
58||Special woven fabrics, lace, embroidery|CTH+STD
59||Coated or industrial textiles|CTH+STD
60||Knitted fabrics|CTH+STD
61||Knitted clothing|CTH+STD
62||Woven clothing|CTH+STD
63||Bed linen, towels and other made-up textiles|CTH+STD
64||Footwear and parts|CTH
65||Headgear and parts|CTH+STD
66||Umbrellas and walking sticks|CTSH+STD
67||Feathers, artificial flowers, hair articles|CTSH+STD
68||Articles of stone, plaster and cement|CTSH+STD
69||Ceramic products|CC
70||Glass and glassware|CTH
71|x|Precious stones, metals and jewellery|CTSH+STD
7102||Diamonds, not set|CTSH+Q(6)
7103||Precious and semi-precious stones|CTSH+Q(20)
7106||Silver, unwrought or semi-manufactured|CTSH+Q(25)
7110||Platinum, unwrought or semi-manufactured|CC
711311|x|Silver jewellery|CTSH+Q(3.5)|Plain
711311|x|Silver jewellery|CTSH+Q(6)|Studded with gemstones
711311|x|Silver jewellery|CTSH+Q(7)|Studded with diamonds
711311|x|Silver jewellery|CTSH+Q(3.5)|Parts
711319|x|Gold jewellery|CTSH+Q(3.5)|Plain
711319|x|Gold jewellery|CTSH+Q(6)|Studded with gemstones
711319|x|Gold jewellery|CTSH+Q(7)|Studded with diamonds
711319|x|Gold jewellery|CTSH+Q(6)|Studded with pearls
711319|x|Gold jewellery|CTSH+Q(3.5)|Parts
711320||Jewellery of base metal clad with precious metal|CTSH+Q(3.5)
7114||Goldsmiths' and silversmiths' wares|CTSH+Q(3.5)
7117||Imitation jewellery|CTSH+Q(35,40,30)
7118||Coin|CTH+Q(1.5)
72|x|Iron and steel|MELT
7201|?|Pig iron|MELT+CTH+Q(50,55,45)
7202|?|Ferro-alloys|MELT+CTH+Q(50,55,45)
7203|?|Directly reduced iron|MELT+CTH+Q(50,55,45)
7204|?|Iron and steel scrap|MELT+CTH+Q(50,55,45)
7205|?|Iron and steel granules and powders|MELT+CTH+Q(50,55,45)
73||Articles of iron or steel|CTH+Q(50,55,45)
74||Copper and copper articles|CTSH+STD
75||Nickel and nickel articles|CTSH+STD
76|x|Aluminium and aluminium articles|CTSH+STD
7601||Unwrought aluminium|STD/ELECTRO
7602||Aluminium scrap|CTH/STD
7603||Aluminium powders and flakes|CTH/STD
7604||Aluminium bars and profiles|CTH/STD
7605||Aluminium wire|CTH/STD
7606||Aluminium plates and sheets|CTH/STD
78||Lead and lead articles|CTSH+STD
79||Zinc and zinc articles|CTSH+STD
80||Tin and tin articles|CTSH+STD
81||Other base metals|CTSH+STD
82||Hand tools and cutlery|CTSH+STD
83||Miscellaneous base metal articles|CTSH+STD
84|x|Machinery and parts|CTSH+STD
8401|x|Nuclear reactors and parts|CTSH/STD
840140||Parts of nuclear reactors|CTH/STD
8407||Petrol engines|CTH/Q(50,55,45)
8408||Diesel engines|CTH/Q(50,55,45)
8409||Engine parts|CTH/Q(50,55,45)
8411|x|Gas turbines|CTSH/STD
841191||Parts of turbo-jets|CTH/STD
841199||Parts of other gas turbines|CTH/STD
8413|x|Pumps for liquids|CTSH/STD
841391||Parts of pumps|CTH/STD
841392||Parts of liquid elevators|CTH/STD
8414|x|Air pumps, compressors and fans|CTSH/STD
841490||Parts of air pumps, compressors and fans|CTH/STD
8415|x|Air conditioners|CTSH/STD
841590||Parts of air conditioners|CTH/STD
8419|x|Heating and cooling plant|CTSH/STD
841990||Parts of heating and cooling plant|CTH/STD
8421|x|Centrifuges and filters|CTSH/STD
842191||Parts of centrifuges|CTH/STD
842199||Parts of filters|CTH/STD
8430||Earth moving and boring machines|CTH/STD
8431||Parts of lifting and earth moving machines|CTH/STD
8443|x|Printers and copiers|CTSH/STD
844391||Parts of printing machinery|CTH/STD
844399||Parts of other printers|CTH/STD
8460||Grinding and polishing machine tools|CTH/STD
8462||Forging, bending and pressing machine tools|CTH/STD
8479|x|Other machines with their own function|CTSH/STD
847990||Parts of 8479 machines|CTH/STD
8481|x|Taps and valves|CTSH/STD
848190||Parts of taps and valves|CTH/STD
8483||Shafts, bearings housings, gears and couplings|CTH/Q(50,55,45)
85|x|Electrical machinery and parts|CTSH+STD
8501||Electric motors and generators|CTH/STD
8502||Generating sets|CTH/STD
8503||Parts of motors and generators|CTH/STD
8504|x|Transformers and converters|CTSH/STD
850490||Parts of transformers and converters|CTH/STD
8506|x|Primary batteries|CTSH/STD
850690||Parts of primary batteries|CTH/STD
8507||Rechargeable batteries|CTH/Q(40)
8511|x|Engine ignition and starting equipment|CTSH/STD
851190||Parts of ignition equipment|CTH/STD
8517|x|Phones and network equipment|CTSH/STD
851771||Aerials and their parts|CTH/STD
851779||Other parts of phones and network equipment|CTH/STD
8536||Switches, fuses, plugs and connectors|CTH/STD
8537||Control panels and cabinets|CTH/STD
8538||Parts for switches and panels|CTH/STD
8539|x|Lamps and LED light sources|CTSH/STD
853951||LED modules|CTH/STD
853990||Parts of lamps|CTH/STD
8541|x|Semiconductor devices|CTSH/STD
854142||Solar cells, not in modules|CTSH+STD
854143||Solar cells in modules or panels|CTSH+STD
854149||Other photosensitive devices|CTSH+STD
854159||Other semiconductor devices|CTSH+STD
854390||Parts of other electrical machines|CTH/STD
8544||Insulated wire and cable|CTSH/STD
86||Railway vehicles and equipment|CTSH+STD
87|x|Vehicles and parts|CTH+Q(45,50,40)
8703||Cars|Q(35)
8706||Chassis with engines|CTH/Q(50,55,45)
8707|?|Vehicle bodies|CTH/Q(50,55,45)
8708|?|Vehicle parts and accessories|CTH/Q(50,55,45)
8711||Motorcycles|Q(50,55,40)
8714||Parts of motorcycles and bicycles|CTH/Q(50,55,40)
8716||Trailers and other vehicles without engines|CTSH+STD
88||Aircraft and parts|CTH/STD
89||Ships and boats|CTSH+STD
90|x|Optical, medical and measuring instruments|CTSH+STD
901814||Scintigraphic apparatus|CTSH/STD
901841||Dental drill engines|CTSH/STD
901849||Other dental instruments|CTSH/STD
901850||Other eye instruments|CTSH/STD
901910||Massage and mechano-therapy apparatus|CTH/STD
9020||Breathing appliances and gas masks|CTH/STD
902121||Artificial teeth|CTSH/STD
902129||Other dental fittings|CTSH/STD
902139||Other artificial body parts|CTH
902213||Dental X-ray apparatus|CTSH/STD
902214||Medical X-ray apparatus|CTSH/STD
902229||Other radiation apparatus|CTSH/STD
902290||X-ray parts and accessories|CTSH+Q(35,40,30)
91||Clocks and watches|CTSH+STD
92||Musical instruments|CTH+STD
93||Arms and ammunition|CTH+STD
94||Furniture, bedding and lamps|CTH+STD
95||Toys, games and sports goods|CTH+STD
96||Miscellaneous manufactured articles|CTSH+STD
97||Works of art and antiques|CTSH+STD
`;

export const AGREEMENT = {
  id: 'uk-india-ceta',
  name: 'India-UK trade deal (CETA)',
  partners: ['IN', 'GB'],
  inForce: '2026-07-15',
  recordYears: { exporter: 5, importer: 4 },
  proofMonths: 12,
  sources: {
    rules: 'https://assets.publishing.service.gov.uk/media/687e5e378adf4250705c96db/uk_india_ceta_annex3a_product_specific_rules_of_origin.pdf',
    chapter: 'https://assets.publishing.service.gov.uk/media/687e58acae8555bab409a070/uk_india_ceta_chapter_3_rules_of_origin.pdf',
    form: 'https://assets.publishing.service.gov.uk/media/687e5e56791bb4d8c309a068/uk_india_ceta_annex3b_origin_declaration_template.pdf',
  },
  standardQvc: [40, 45, 35],
};

export function parseTerm(term) {
  let m;
  if ((m = /^Q\(([\d.,]+)\)$/.exec(term))) {
    const n = m[1].split(',').map(Number);
    return { kind: 'QVC', min: n.length === 1 ? [n[0], n[0], n[0]] : n };
  }
  if (term === 'STD') return { kind: 'QVC', min: AGREEMENT.standardQvc, standard: true };
  if ((m = /^LIM\(([\d,]+);(\d+)\)$/.exec(term))) return { kind: 'LIMIT', chapters: m[1].split(','), max: Number(m[2]) };
  if ((m = /^(CC|CTH|CTSH)((?:-\d+)*)$/.exec(term))) {
    return { kind: 'SHIFT', level: m[1], digits: { CC: 2, CTH: 4, CTSH: 6 }[m[1]], exclude: m[2].split('-').filter(Boolean) };
  }
  if (term === 'WO') return { kind: 'WO' };
  if (['MELT', 'ELECTRO', 'REACTION', 'BLEND', 'MIX'].includes(term)) return { kind: 'PROCESS', process: term };
  throw new Error(`Unknown rule term: ${term}`);
}

export const RULES = TEXT.trim().split('\n').map((line) => {
  const [code, flags, description, rule, variant] = line.split('|');
  return {
    code, description, rule,
    ex: flags.includes('x'),
    unsure: flags.includes('?'),
    variant: variant || null,
    options: rule.split('/').map((o) => o.split('+').map(parseTerm)),
  };
});

/** All rows for the narrowest code that covers this product. More than one means the user has to say which fits. */
export function findRules(hs) {
  for (let len = 6; len >= 2; len -= 2) {
    const rows = RULES.filter((r) => r.code.length === len && hs.startsWith(r.code));
    if (rows.length && hs.length >= len) return rows;
  }
  return [];
}
