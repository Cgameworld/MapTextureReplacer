import React, { PropsWithChildren, useContext, useLayoutEffect, useRef } from 'react';
import { ConfirmationDialog, ConfirmationDialogProps, FormattedParagraphs } from 'cs2/ui';
import engine from 'cohtml/cohtml';
import { VanillaComponentsResolver } from '../../types/internal';
import { useValue } from 'cs2/api';
import { ClearTexturePaint, MapCoverage$ } from '../bindings';

const MESSAGE = 'Are you sure you want to delete all texture paint on this map? Recommended only for new saves.';
const BACKUP_MESSAGE = 'If you are on an existing save, please back up your save before continuing';

// vanilla renders children below the message, the shipped typings just omit the prop
const ConfirmationDialogWithContent = ConfirmationDialog as React.FC<PropsWithChildren<ConfirmationDialogProps>>;

const DeleteTexturePaintDialog: React.FC = () => {
    const { DialogClasses } = VanillaComponentsResolver.instance;
    const contentRef = useRef<HTMLDivElement>(null);

    // vanilla Dialog has no width prop, so widen its root panel found by the resolved dialog class
    useLayoutEffect(() => {
        let el: HTMLElement | null = contentRef.current;
        while (el && !el.classList.contains(DialogClasses.dialog)) el = el.parentElement;
        if (el) {
            el.style.width = '590rem',
            el.style.marginTop = '-150rem'
        };
    }, []);

    return (
        <ConfirmationDialogWithContent
            title="Delete All Texture Paint"
            message={MESSAGE}
            confirm="Delete All"
            cancel="Cancel"
            onConfirm={() => ClearTexturePaint()}
        >
            <div ref={contentRef}>
                <FormattedParagraphs theme={{ paragraphs: DialogClasses.paragraphs }} style={{ marginTop: '14rem' }}>{BACKUP_MESSAGE}</FormattedParagraphs>
            </div>
        </ConfirmationDialogWithContent>
    );
};

const ClearTexturePaintButton: React.FC = () => {
    const dialogs = useContext(VanillaComponentsResolver.instance.DialogStack);
    const coverage = useValue(MapCoverage$);
    const percentText = coverage < 0 ? '-' : (coverage > 0 && coverage < 1 ? '<1' : String(Math.round(coverage)));

    const onClick = () => {
        engine.trigger('audio.playSound', 'select-item', 1);
        dialogs.showDialog(<DeleteTexturePaintDialog />);
    };

    return (
        <div className="field_MBO" style={{ minHeight: '52.5rem' }}>
            <div className="label_DGc label_ZLb" style={{ whiteSpace: 'nowrap' }}>{`Coverage: (${percentText}%)`}</div>
            <button className="button_WWa button_SH8" style={{ flex: '0 0 auto' }} onClick={onClick}>
                Delete All Texture Paint
            </button>
        </div>
    );
};

export default ClearTexturePaintButton;
