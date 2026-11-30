import React from 'react';

// paint-well holes of Palette_Button.svg in its 32-unit viewBox
const WELLS = [
    { cx: 19.71, cy: 11.35, r: 2.31, color: '#D85F52' },
    { cx: 13.56, cy: 9.68, r: 2.31, color: '#E0BB4F' },
    { cx: 7.93, cy: 12.07, r: 2.31, color: '#6DB36D' },
    { cx: 6.59, cy: 18.18, r: 1.85, color: '#5B98D2' },
];

const ICON_SIZE = 34;
const SCALE = ICON_SIZE / 32;

const PaletteIcon: React.FC<{ filled: boolean }> = ({ filled }) => (
    <div style={{ position: 'relative', width: `${ICON_SIZE}rem`, height: `${ICON_SIZE}rem` }}>
        <div className="tinted-icon_iKo icon_OPJ" style={{ maskImage: 'url(Media/Game/Icons/NewUI/Palette_Button.svg)', width: `${ICON_SIZE}rem`, height: `${ICON_SIZE}rem`, marginRight: '0rem' }} />
        {filled && WELLS.map(w => {
            const size = w.r * 2 * SCALE;
            return (
                <div
                    key={w.color}
                    style={{
                        position: 'absolute',
                        left: `${w.cx * SCALE - size / 2}rem`,
                        top: `${w.cy * SCALE - size / 2}rem`,
                        width: `${size}rem`,
                        height: `${size}rem`,
                        borderRadius: '50%',
                        backgroundColor: w.color,
                    }}
                />
            );
        })}
    </div>
);

export default PaletteIcon;
