// Physics & Chemistry SI Unit Converter (100% offline)

import { formatNumber } from "../math/analysis";

export interface UnitDefinition {
  id: string;
  name: string;
  symbol: string;
  toBase: (value: number) => number;
  fromBase: (baseValue: number) => number;
}

export interface UnitCategory {
  id: string;
  name: string;
  baseSymbol: string;
  units: UnitDefinition[];
}

function linearUnit(id: string, name: string, symbol: string, factorToBase: number): UnitDefinition {
  return {
    id,
    name,
    symbol,
    toBase: (v) => v * factorToBase,
    fromBase: (b) => b / factorToBase,
  };
}

export const SI_CATEGORIES: readonly UnitCategory[] = [
  {
    id: "length",
    name: "Uzunluk",
    baseSymbol: "m",
    units: [
      linearUnit("m", "Metre (SI)", "m", 1),
      linearUnit("km", "Kilometre", "km", 1e3),
      linearUnit("cm", "Santimetre", "cm", 1e-2),
      linearUnit("mm", "Milimetre", "mm", 1e-3),
      linearUnit("um", "Mikrometre", "µm", 1e-6),
      linearUnit("nm", "Nanometre", "nm", 1e-9),
      linearUnit("angstrom", "Angstrom", "Å", 1e-10),
      linearUnit("inch", "İnç", "in", 0.0254),
      linearUnit("mile", "Kara mili", "mi", 1609.344),
    ],
  },
  {
    id: "mass",
    name: "Kütle",
    baseSymbol: "kg",
    units: [
      linearUnit("kg", "Kilogram (SI)", "kg", 1),
      linearUnit("g", "Gram", "g", 1e-3),
      linearUnit("mg", "Miligram", "mg", 1e-6),
      linearUnit("ug", "Mikrogram", "µg", 1e-9),
      linearUnit("ton", "Ton", "t", 1e3),
      linearUnit("u", "Atomik kütle birimi", "akb (u)", 1.6605390666e-27),
      linearUnit("lb", "Libre (Pound)", "lb", 0.45359237),
    ],
  },
  {
    id: "time",
    name: "Zaman",
    baseSymbol: "s",
    units: [
      linearUnit("s", "Saniye (SI)", "s", 1),
      linearUnit("ms", "Milisaniye", "ms", 1e-3),
      linearUnit("us", "Mikrosaniye", "µs", 1e-6),
      linearUnit("ns", "Nanosaniye", "ns", 1e-9),
      linearUnit("min", "Dakika", "dk", 60),
      linearUnit("h", "Saat", "sa", 3600),
      linearUnit("day", "Gün", "gün", 86400),
    ],
  },
  {
    id: "temperature",
    name: "Sıcaklık",
    baseSymbol: "K",
    units: [
      {
        id: "K",
        name: "Kelvin (SI)",
        symbol: "K",
        toBase: (v) => v,
        fromBase: (b) => b,
      },
      {
        id: "C",
        name: "Santigrat (Celsius)",
        symbol: "°C",
        toBase: (v) => v + 273.15,
        fromBase: (b) => b - 273.15,
      },
      {
        id: "F",
        name: "Fahrenhayt",
        symbol: "°F",
        toBase: (v) => ((v - 32) * 5) / 9 + 273.15,
        fromBase: (b) => ((b - 273.15) * 9) / 5 + 32,
      },
    ],
  },
  {
    id: "force",
    name: "Kuvvet",
    baseSymbol: "N",
    units: [
      linearUnit("N", "Newton (SI)", "N", 1),
      linearUnit("kN", "Kilonewton", "kN", 1e3),
      linearUnit("mN", "Milinewton", "mN", 1e-3),
      linearUnit("dyn", "Dyn (CGS)", "dyn", 1e-5),
      linearUnit("kgf", "Kilogram-kuvvet", "kgf", 9.80665),
    ],
  },
  {
    id: "energy",
    name: "Enerji ve İş",
    baseSymbol: "J",
    units: [
      linearUnit("J", "Joule (SI)", "J", 1),
      linearUnit("kJ", "Kilojoule", "kJ", 1e3),
      linearUnit("MJ", "Megajoule", "MJ", 1e6),
      linearUnit("cal", "Kalori (termokimyasal)", "cal", 4.184),
      linearUnit("kcal", "Kilokalori", "kcal", 4184),
      linearUnit("eV", "Elektronvolt", "eV", 1.602176634e-19),
      linearUnit("kWh", "Kilovatsaat", "kWh", 3.6e6),
    ],
  },
  {
    id: "pressure",
    name: "Basınç",
    baseSymbol: "Pa",
    units: [
      linearUnit("Pa", "Paskal (SI)", "Pa", 1),
      linearUnit("kPa", "Kilopaskal", "kPa", 1e3),
      linearUnit("MPa", "Megapaskal", "MPa", 1e6),
      linearUnit("bar", "Bar", "bar", 1e5),
      linearUnit("atm", "Standart atmosfer", "atm", 101325),
      linearUnit("mmHg", "Milimetre cıva (Torr)", "mmHg", 133.322368421),
    ],
  },
  {
    id: "speed",
    name: "Hız",
    baseSymbol: "m/s",
    units: [
      linearUnit("mps", "Metre/saniye (SI)", "m/s", 1),
      linearUnit("kmh", "Kilometre/saat", "km/sa", 1 / 3.6),
      linearUnit("cms", "Santimetre/saniye", "cm/s", 0.01),
      linearUnit("mph", "Mil/saat", "mil/sa", 0.44704),
      linearUnit("knot", "Deniz mili/saat (Knot)", "kt", 1852 / 3600),
    ],
  },
  {
    id: "power",
    name: "Güç",
    baseSymbol: "W",
    units: [
      linearUnit("W", "Watt (SI)", "W", 1),
      linearUnit("mW", "Miliwatt", "mW", 1e-3),
      linearUnit("kW", "Kilowatt", "kW", 1e3),
      linearUnit("MW", "Megawatt", "MW", 1e6),
      linearUnit("hp", "Beygir gücü (metrik)", "BG", 735.49875),
    ],
  },
  {
    id: "chemistry",
    name: "Hacim ve Miktar (Kimya)",
    baseSymbol: "m³",
    units: [
      linearUnit("m3", "Metreküp (SI)", "m³", 1),
      linearUnit("L", "Litre (dm³)", "L", 1e-3),
      linearUnit("mL", "Mililitre (cm³)", "mL", 1e-6),
      linearUnit("uL", "Mikrolitre", "µL", 1e-9),
    ],
  },
];

export interface ConversionResult {
  category: UnitCategory;
  fromUnit: UnitDefinition;
  toUnit: UnitDefinition;
  inputValue: number;
  outputValue: number;
  baseValue: number;
  formulaNote: string;
  allConversions: Array<{ unit: UnitDefinition; value: number; formatted: string }>;
}

export function convertSiUnit(
  categoryId: string,
  fromUnitId: string,
  toUnitId: string,
  inputValue: number
): ConversionResult | null {
  const category = SI_CATEGORIES.find((c) => c.id === categoryId) ?? SI_CATEGORIES[0];
  if (!category) return null;
  const fromUnit = category.units.find((u) => u.id === fromUnitId) ?? category.units[0]!;
  const toUnit = category.units.find((u) => u.id === toUnitId) ?? category.units[1] ?? category.units[0]!;

  const baseValue = fromUnit.toBase(inputValue);
  const outputValue = toUnit.fromBase(baseValue);

  let formulaNote: string;
  if (category.id === "temperature") {
    formulaNote = `${formatNumber(inputValue, 4)} ${fromUnit.symbol} → ${formatNumber(baseValue, 4)} K → ${formatNumber(outputValue, 4)} ${toUnit.symbol}`;
  } else {
    const unitRatio = toUnit.fromBase(fromUnit.toBase(1));
    formulaNote = `1 ${fromUnit.symbol} = ${formatNumber(unitRatio, 6)} ${toUnit.symbol}`;
  }

  const allConversions = category.units.map((unit) => {
    const val = unit.fromBase(baseValue);
    return {
      unit,
      value: val,
      formatted: formatNumber(val, 6),
    };
  });

  return {
    category,
    fromUnit,
    toUnit,
    inputValue,
    outputValue,
    baseValue,
    formulaNote,
    allConversions,
  };
}
