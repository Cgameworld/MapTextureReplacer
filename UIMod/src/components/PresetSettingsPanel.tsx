import React, { useEffect, useState } from 'react';
import { useValue } from 'cs2/api';
import engine from 'cohtml/cohtml';
import styles from './MapTextureReplacerWindow.module.scss';
import { PanelFrame } from './DraggablePanel';
import ToggleButton from './ToggleButton';
import { usePresets, useConfirmDeletePreset } from './PresetTabs';
import { ShowPresetBar$, SetShowPresetBar, RenamePreset, MovePreset } from '../bindings';

// mirrors MaxPresetNameLength in MapTextureReplacerSystem.Presets
const MAX_NAME_LENGTH = 20;

const IconButton: React.FC<{ src: string; disabled?: boolean; onClick: () => void }> = ({ src, disabled, onClick }) => (
    <button
        className={`button_bvQ ${styles.presetIconButton}`}
        disabled={disabled}
        onClick={() => {
            if (!disabled) {
                engine.trigger('audio.playSound', 'select-item', 1);
                onClick();
            }
        }}
    >
        <div className="tinted-icon_iKo" style={{ maskImage: `url(${src})`, width: '18rem', height: '18rem' }} />
    </button>
);

// edited locally and only sent on blur/Enter, an empty name snaps back to the current one
const PresetNameInput: React.FC<{ index: number; name: string }> = ({ index, name }) => {
    const [value, setValue] = useState(name);

    useEffect(() => { setValue(name); }, [name]);

    const commit = () => {
        const trimmed = value.trim();
        if (trimmed.length > 0 && trimmed !== name) RenamePreset(index, trimmed);
        else setValue(name);
    };

    return (
        <input
            className={`input_Wfi ${styles.presetSettingsInput}`}
            type="text"
            maxLength={MAX_NAME_LENGTH}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }}
        />
    );
};

const PresetSettingsPanel: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const { names } = usePresets();
    const showBar = useValue(ShowPresetBar$);
    const confirmDelete = useConfirmDeletePreset(names);

    return (
        <PanelFrame title="Presets" onClose={onClose} style={{ width: '360rem', marginLeft: '6rem' }}>
            <div style={{ padding: '8rem' }}>
                <div className="field_MBO" style={{ minHeight: '52.5rem' }}>
                    <div className="label_DGc label_ZLb">Show Preset Bar</div>
                    <ToggleButton active={showBar} onClick={() => SetShowPresetBar(!showBar)} />
                </div>
                {names.map((name, index) => (
                    <div key={index} className={styles.presetSettingsRow}>
                        <PresetNameInput index={index} name={name} />
                        <IconButton src="Media/Glyphs/StrokeArrowUp.svg" disabled={index === 0} onClick={() => MovePreset(index, index - 1)} />
                        <IconButton src="Media/Glyphs/StrokeArrowDown.svg" disabled={index === names.length - 1} onClick={() => MovePreset(index, index + 1)} />
                        <IconButton src="Media/Glyphs/Trash.svg" disabled={names.length <= 1} onClick={() => confirmDelete(index)} />
                    </div>
                ))}
            </div>
        </PanelFrame>
    );
};

export default PresetSettingsPanel;
