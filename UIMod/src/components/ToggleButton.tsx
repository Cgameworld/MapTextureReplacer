import React from 'react';
import engine from 'cohtml/cohtml';

interface ToggleButtonProps {
    active: boolean;
    onClick: () => void;
    text?: string;
    inactiveText?: string;
    style?: React.CSSProperties;
}

// on/off switch styled like the Compass mod's cardinal direction mode button
const ToggleButton: React.FC<ToggleButtonProps> = ({ active, onClick, text = 'On', inactiveText = 'Off', style = {} }) => (
    <button
        className="button_WWa button_SH8"
        style={{
            backgroundColor: active ? 'var(--selectedColor)' : 'var(--menuHoverColorBright)',
            color: active ? 'white' : 'var(--menuText1Normal)',
            ...style,
        }}
        onClick={() => {
            onClick();
            engine.trigger('audio.playSound', 'select-item', 1);
        }}
    >
        {active ? text : inactiveText}
    </button>
);

export default ToggleButton;
