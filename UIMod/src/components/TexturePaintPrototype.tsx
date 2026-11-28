// PROTOTYPE, throwaway: three layouts for the Texture Paint tab, cycled with the pill at the top
import React, { useState } from 'react';
import { useValue } from 'cs2/api';
import engine from 'cohtml/cohtml';
import { VanillaComponentsResolver } from '../../types/internal';
import { PaintBrushIcons$ } from '../bindings';
import styles from './TexturePaintPrototype.module.scss';

const BRUSHES = [
    { short: 'Dry', name: 'Material Dry Brush' },
    { short: 'Lush', name: 'Material Lush Brush' },
    { short: 'Dirt', name: 'Material Dirt Brush' },
    { short: 'Sand', name: 'Material Sand Brush' },
];

interface VariantProps {
    icons: string[];
    brushFields: (i: number) => React.ReactNode;
}

const playSelect = () => engine.trigger('audio.playSound', 'select-item', 1);

const BrushIcon: React.FC<{ src?: string; className: string }> = ({ src, className }) =>
    src ? <img src={src} className={className} /> : <div className={className} />;

// A: every brush visible, vanilla info-panel foldouts with the brush icon in the header
const VariantFoldouts: React.FC<VariantProps> = ({ icons, brushFields }) => {
    const { InfoSectionFoldout } = VanillaComponentsResolver.instance;
    return (
    <>
        {BRUSHES.map((b, i) => (
            <InfoSectionFoldout
                key={b.short}
                initialExpanded={i === 0}
                className={styles.foldout}
                header={
                    <div className={styles.foldHeader}>
                        <BrushIcon src={icons[i]} className={styles.foldIcon} />
                        <div className={styles.foldTitle}>{b.name}</div>
                    </div>
                }
            >
                <div className={styles.foldBody}>{brushFields(i)}</div>
            </InfoSectionFoldout>
        ))}
    </>
    );
};

// B: toolbar-style asset tiles pick one brush, its settings sit below
const VariantTiles: React.FC<VariantProps> = ({ icons, brushFields }) => {
    const [selected, setSelected] = useState(0);
    const grid = VanillaComponentsResolver.instance.ItemGridClasses;
    return (
        <>
            <div className={styles.tileRow}>
                {BRUSHES.map((b, i) => (
                    <button key={b.short} className={`${grid.item} ${selected === i ? 'selected' : ''}`} onClick={() => { setSelected(i); playSelect(); }}>
                        <div className={grid.itemInner} />
                        <BrushIcon src={icons[i]} className={grid.thumbnail} />
                    </button>
                ))}
            </div>
            <div className={styles.tileTitle}>{BRUSHES[selected].name}</div>
            {brushFields(selected)}
        </>
    );
};

// C: vertical icon rail on the left, selected brush settings on the right
const VariantRail: React.FC<VariantProps> = ({ icons, brushFields }) => {
    const [selected, setSelected] = useState(0);
    return (
        <div className={styles.railLayout}>
            <div className={styles.rail}>
                {BRUSHES.map((b, i) => (
                    <button key={b.short} className={`${styles.railButton} ${selected === i ? styles.railSelected : ''}`} onClick={() => { setSelected(i); playSelect(); }}>
                        <BrushIcon src={icons[i]} className={styles.railIcon} />
                        <div className={styles.railLabel}>{b.short}</div>
                    </button>
                ))}
            </div>
            <div className={styles.railContent}>
                <div className={styles.railTitle}>{BRUSHES[selected].name}</div>
                {brushFields(selected)}
            </div>
        </div>
    );
};

const VARIANTS: { key: string; name: string; Component: React.FC<VariantProps> }[] = [
    { key: 'A', name: 'Foldouts', Component: VariantFoldouts },
    { key: 'B', name: 'Brush tiles', Component: VariantTiles },
    { key: 'C', name: 'Side rail', Component: VariantRail },
];

let lastVariant = 0;  // survives tab switches so the pick isn't lost

const TexturePaintPrototype: React.FC<{ brushFields: (i: number) => React.ReactNode }> = ({ brushFields }) => {
    const [variant, setVariant] = useState(lastVariant);
    const raw = useValue(PaintBrushIcons$);
    let icons: string[] = [];
    try { icons = JSON.parse(raw || '[]'); } catch { icons = []; }

    const cycle = (step: number) => {
        const next = (variant + step + VARIANTS.length) % VARIANTS.length;
        lastVariant = next;
        setVariant(next);
        playSelect();
    };

    const { key, name, Component } = VARIANTS[variant];

    return (
        <>
            <div className={styles.switcher}>
                <button className={styles.switcherArrow} onClick={() => cycle(-1)}>{'<'}</button>
                <div className={styles.switcherLabel}>PROTOTYPE {key} · {name}</div>
                <button className={styles.switcherArrow} onClick={() => cycle(1)}>{'>'}</button>
            </div>
            <Component key={key} icons={icons} brushFields={brushFields} />
        </>
    );
};

export default TexturePaintPrototype;
