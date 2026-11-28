import React, { useContext, useEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { useValue } from 'cs2/api';
import { ConfirmationDialog } from 'cs2/ui';
import engine from 'cohtml/cohtml';
import { VanillaComponentsResolver } from '../../types/internal';
import styles from './MapTextureReplacerWindow.module.scss';
import { getPortalContainer, ScrollableDropdown } from './Dropdown';
import { Presets$, ShowPresetBar$, AddPreset, SelectPreset, DeletePreset } from '../bindings';

// more presets than this collapse into the overflow menu, sized so the row never wraps at the 450rem window width
const MAX_VISIBLE_TABS = 3;
const ADD_ID = 'add';
const MORE_ID = 'more';
const SETTINGS_ID = 'settings';

interface PresetState {
    names: string[];
    active: number;
}

export const usePresets = (): PresetState => {
    const raw = useValue(Presets$);
    try {
        const parsed = JSON.parse(raw || '{}');
        return { names: parsed.names ?? [], active: parsed.active ?? 0 };
    } catch {
        return { names: [], active: 0 };
    }
};

export const useConfirmDeletePreset = (names: string[]) => {
    const dialogs = useContext(VanillaComponentsResolver.instance.DialogStack);
    return (index: number) => {
        dialogs.showDialog(
            <ConfirmationDialog
                title="Delete Preset"
                message={`Delete ${names[index]}? Its pack, textures, tiling and adjustments will be lost.`}
                confirm="Delete"
                cancel="Cancel"
                onConfirm={() => DeletePreset(index)}
            />
        );
    };
};

// first tabs in order, the selected one swapped into the last visible spot when it would otherwise be hidden
const visibleIndices = (count: number, selected: number): number[] => {
    const shown = Array.from({ length: Math.min(count, MAX_VISIBLE_TABS) }, (_, i) => i);
    if (count > MAX_VISIBLE_TABS && !shown.includes(selected)) shown[shown.length - 1] = selected;
    return shown;
};

const TabIcon: React.FC<{ src: string }> = ({ src }) => (
    <div className={styles.iconTabLabel}>
        <div className="tinted-icon_iKo" style={{ maskImage: `url(${src})`, width: '20rem', height: '20rem' }} />
    </div>
);

interface OverflowMenuProps {
    anchor: HTMLElement;
    items: { index: number; name: string }[];
    onPick: (index: number) => void;
    onClose: () => void;
}

const OverflowMenu: React.FC<OverflowMenuProps> = ({ anchor, items, onPick, onClose }) => {
    const menuRef = useRef<HTMLDivElement | null>(null);
    const rect = anchor.getBoundingClientRect();

    // clicks on the anchor are left to the tab so it can toggle the menu closed
    useEffect(() => {
        const onDocumentClick = (e: MouseEvent) => {
            const target = e.target as Node;
            if (!menuRef.current?.contains(target) && !anchor.contains(target)) onClose();
        };
        document.addEventListener('click', onDocumentClick, true);
        return () => document.removeEventListener('click', onDocumentClick, true);
    }, [anchor, onClose]);

    return ReactDOM.createPortal(
        <div ref={menuRef} style={{ display: 'flex', position: 'absolute', top: rect.bottom + window.scrollY, left: rect.left + window.scrollX, width: '180rem', zIndex: 9999 }}>
            <div className="dropdown-popup_mMv" style={{ maxWidth: 'inherit', width: '100%' }}>
                <div className="dropdown-menu_jf2 dropdown-menu_Swd">
                    <ScrollableDropdown maxHeight={300} itemCount={items.length}>
                        {items.map(item => (
                            <button key={item.index} className="dropdown-item_sZT" style={{ padding: '5rem', height: 'auto' }} onClick={() => onPick(item.index)}>
                                <span>{item.name}</span>
                            </button>
                        ))}
                    </ScrollableDropdown>
                </div>
            </div>
        </div>,
        getPortalContainer()
    );
};

interface PresetTabsProps {
    onLoadingChange: (loading: boolean) => void;
    onToggleSettings: () => void;
}

const PresetTabs: React.FC<PresetTabsProps> = ({ onLoadingChange, onToggleSettings }) => {
    const { TabBar, Tab, DescriptionTooltip } = VanillaComponentsResolver.instance;
    const { names, active } = usePresets();
    const showBar = useValue(ShowPresetBar$);
    const confirmDelete = useConfirmDeletePreset(names);
    const [pending, setPending] = useState<number | null>(null);
    const [menuOpen, setMenuOpen] = useState(false);
    const moreRef = useRef<HTMLDivElement | null>(null);

    // C# confirmed the switch (or the list changed under it)
    useEffect(() => { setPending(null); }, [active, names.length]);
    useEffect(() => { if (names.length <= MAX_VISIBLE_TABS) setMenuOpen(false); }, [names.length]);
    useEffect(() => { onLoadingChange(pending !== null); }, [pending]);

    const selected = pending ?? active;
    const shown = visibleIndices(names.length, selected);
    const hidden = names.map((name, index) => ({ index, name })).filter(item => !shown.includes(item.index));

    // the tab highlight and Loading... render first, then the texture reload stalls the frame
    const select = (index: number) => {
        if (index !== active && pending === null) {
            setPending(index);
            setTimeout(() => SelectPreset(index), 100);
        }
    };

    const onSelect = (id: unknown) => {
        engine.trigger('audio.playSound', 'select-item', 1);
        if (id === ADD_ID) {
            if (pending === null) AddPreset();
        } else if (id === MORE_ID) {
            setMenuOpen(open => !open);
        } else if (id === SETTINGS_ID) {
            onToggleSettings();
        } else {
            select(id as number);
        }
    };

    const onPickHidden = (index: number) => {
        engine.trigger('audio.playSound', 'select-item', 1);
        setMenuOpen(false);
        select(index);
    };

    const onDeleteClick = (e: React.MouseEvent, index: number) => {
        e.stopPropagation();
        engine.trigger('audio.playSound', 'select-item', 1);
        confirmDelete(index);
    };

    if (names.length === 0 || !showBar) return null;

    return (
        <>
            <TabBar className={styles.presetTabBar}>
                <div className={styles.presetStripLead} />
                {shown.map(index => (
                    <Tab key={index} id={index} selectedId={selected} onSelect={onSelect} className={`${styles.presetTab} ${styles.presetNameTab}`}>
                        <div className={styles.presetTabLabel}>
                            <span className={styles.presetTabName}>{names[index]}</span>
                            {index === selected && names.length > 1 && pending === null && (
                                <div className={`tinted-icon_iKo ${styles.presetDelete}`} style={{ maskImage: 'url(Media/Glyphs/Close.svg)' }} onClick={(e) => onDeleteClick(e, index)} />
                            )}
                        </div>
                    </Tab>
                ))}
                {hidden.length > 0 && (
                    <Tab id={MORE_ID} selectedId={selected} onSelect={onSelect} className={styles.presetTab}>
                        <div ref={moreRef}>
                            <TabIcon src="Media/Glyphs/More.svg" />
                        </div>
                    </Tab>
                )}
                <Tab id={ADD_ID} selectedId={selected} onSelect={onSelect} className={styles.presetTab}>
                    <DescriptionTooltip title="Add Preset" description="Save the current pack, textures, tiling and adjustments as a new preset">
                        <TabIcon src="Media/Glyphs/Plus.svg" />
                    </DescriptionTooltip>
                </Tab>
                <Tab id={SETTINGS_ID} selectedId={selected} onSelect={onSelect} className={styles.presetTab}>
                    <DescriptionTooltip title="Preset Settings" description="Rename, reorder or delete presets, and toggle the preset bar">
                        <TabIcon src="Media/Glyphs/Gear.svg" />
                    </DescriptionTooltip>
                </Tab>
                <div className={styles.presetStripTail} />
            </TabBar>
            {menuOpen && hidden.length > 0 && moreRef.current && (
                <OverflowMenu anchor={moreRef.current} items={hidden} onPick={onPickHidden} onClose={() => setMenuOpen(false)} />
            )}
        </>
    );
};

export default PresetTabs;
