import React, { useContext, useEffect, useLayoutEffect, useRef } from 'react';
import { useValue } from 'cs2/api';
import { VanillaComponentsResolver } from '../../types/internal';
import { PaintCoverage$, DismissPaintCoverage, SetActiveTab, SetWindowOpen } from '../bindings';

// built on the vanilla Dialog (what ConfirmationDialog wraps) so both buttons can use the green dialog-button theme
const PaintCoverageDialog: React.FC<{ percent: number }> = ({ percent }) => {
    const { Dialog, DialogContext, Button, DialogClasses, DialogButtonClasses } = VanillaComponentsResolver.instance;
    const dialog = useContext(DialogContext);
    const contentRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        let el: HTMLElement | null = contentRef.current;
        while (el && !el.classList.contains(DialogClasses.dialog)) el = el.parentElement;
        if (el) {
            el.style.width = '650rem',
            el.style.marginTop = '-150rem'
        };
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
                    <div>{`${Math.round(percent)}% of this map is covered with texture paint, so this pack's textures will be mostly hidden.`}</div>
                    <div style={{ marginTop: '16rem' }}>To fix, go to the Texture Paint tab and either delete all existing texture paint or tweak texture paint settings</div>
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
