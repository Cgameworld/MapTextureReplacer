import React from 'react';
import { useValue } from 'cs2/api';
import { VanillaComponentsResolver } from '../../types/internal';
import { PaintBrushIcons$ } from '../bindings';
import styles from './PaintBrushFoldouts.module.scss';

const BRUSHES = ['Material Dry Brush', 'Material Lush Brush', 'Material Dirt Brush', 'Material Sand Brush'];

const PaintBrushFoldouts: React.FC<{ brushFields: (i: number) => React.ReactNode }> = ({ brushFields }) => {
    const { InfoSectionFoldout } = VanillaComponentsResolver.instance;
    const raw = useValue(PaintBrushIcons$);
    let icons: string[] = [];
    try { icons = JSON.parse(raw || '[]'); } catch { icons = []; }

    return (
        <div className={styles.foldouts}>
            {BRUSHES.map((name, i) => (
                <InfoSectionFoldout
                    key={name}
                    initialExpanded={false}
                    className={styles.foldout}
                    header={
                        <div className={styles.foldHeader}>
                            {icons[i] ? <img src={icons[i]} className={styles.foldIcon} /> : <div className={styles.foldIcon} />}
                            <div className={styles.foldTitle}>{name}</div>
                        </div>
                    }
                >
                    <div className={styles.foldBody}>{brushFields(i)}</div>
                </InfoSectionFoldout>
            ))}
        </div>
    );
};

export default PaintBrushFoldouts;
