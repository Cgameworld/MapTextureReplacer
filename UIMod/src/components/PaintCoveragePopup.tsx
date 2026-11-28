import React, { useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { useValue } from 'cs2/api';
import { VanillaComponentsResolver } from '../../types/internal';
import { PaintCoverage$, DismissPaintCoverage, SetActiveTab, SetWindowOpen } from '../bindings';

const FIX_MESSAGE = 'Remove the paint to see the pack\'s ground, or set matching textures in the Texture Paint tab.';

// built on the vanilla Dialog (what ConfirmationDialog wraps) so both buttons can use the green dialog-button theme
const PaintCoverageDialog: React.FC<{ percent: number }> = ({ percent }) => {
    const { Dialog, DialogContext, Button, DialogClasses, DialogButtonClasses } = VanillaComponentsResolver.instance;
    const dialog = useContext(DialogContext);
    const contentRef = useRef<HTMLDivElement>(null);

    // vanilla Dialog has no width prop, so widen its root panel found by the resolved dialog class
    useLayoutEffect(() => {
        let el: HTMLElement | null = contentRef.current;
        while (el && !el.classList.contains(DialogClasses.dialog)) el = el.parentElement;
        if (el) el.style.width = '650rem';
    }, []);

    const close = () => {
        dialog.onClose();
        DismissPaintCoverage();
    };

    const openTexturePaintTab = () => {
        close();
        SetActiveTab('TEXTURE_PAINT');
        SetWindowOpen(true);
    };

    return (
        <Dialog
            title="Texture Paint Coverage"
            onClose={close}
            buttons={
                <div className={DialogClasses.buttons}>
                    <Button theme={DialogButtonClasses} className={DialogClasses.button} onSelect={close}>OK</Button>
                    <Button theme={DialogButtonClasses} className={DialogClasses.button} onSelect={openTexturePaintTab}>Go to Texture Paint</Button>
                </div>
            }
        >
            {/* full width so the text column wraps inside the panel instead of pushing the row past its edges */}
            <div ref={contentRef} className={DialogClasses.iconLayout} style={{ width: '100%', alignItems: 'center' }}>
                <div className={`tinted-icon_iKo ${DialogClasses.icon}`} style={{ maskImage: 'url(Media/Glyphs/Warning.svg)', backgroundColor: 'var(--warningColor)', width: '64rem', height: '64rem', flex: '0 0 auto' }} />
                <div className={DialogClasses.mainColumn} style={{ textAlign: 'left' }}>
                    <div>{`${Math.round(percent)}% of this map is covered with painted textures, but this pack has no custom painted textures.`}</div>
                    <div style={{ marginTop: '16rem' }}>{FIX_MESSAGE}</div>
                </div>
            </div>
        </Dialog>
    );
};

// always mounted so a measurement that lands after a pack change still opens the dialog
const PaintCoveragePopup: React.FC = () => {
    const percent = useValue(PaintCoverage$);
    const dialogs = useContext(VanillaComponentsResolver.instance.DialogStack);

    useEffect(() => {
        if (percent >= 0) dialogs.showDialog(<PaintCoverageDialog percent={percent} />);
    }, [percent]);

    return null;
};

export default PaintCoveragePopup;
