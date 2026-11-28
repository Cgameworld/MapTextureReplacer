//from Traffic mod

import { ReactElement, PropsWithChildren, ReactNode, Context } from "react";
import { TooltipProps, ButtonProps, InfoSectionFoldoutProps } from "cs2/ui";
import { getModule } from "cs2/modding";

interface DescriptionTooltipProps extends Omit<TooltipProps, 'tooltip'> {
    title: string | null;
    description: string | null;
}

interface TabBarProps {
    className?: string;
    children?: ReactNode;
}

interface TabProps {
    id: unknown;
    selectedId: unknown;
    uiTag?: string;
    disabled?: boolean;
    selectSound?: unknown;
    className?: string;
    children?: ReactNode;
    onSelect: (id: unknown) => void;
}

interface DialogStackValue {
    showDialog: (dialog: ReactElement) => void;
    closeAll: () => void;
}

interface DialogClasses {
    dialog: string;
    paragraphs: string;
    iconLayout: string;
    icon: string;
    mainColumn: string;
    buttons: string;
    button: string;
}

interface DialogProps {
    title?: ReactNode;
    buttons?: ReactNode;
    content?: ReactNode;
    wide?: boolean;
    onClose?: () => void;
    children?: ReactNode;
}

interface DialogContextValue {
    onClose: () => void;
}

interface DialogButtonClasses {
    button: string;
    negative: string;
    blue: string;
}

export interface RgbaColor {
    r: number;
    g: number;
    b: number;
    a: number;
}

interface ColorCustomizeFieldProps {
    value: RgbaColor;
    onChange: (color: RgbaColor) => void;
    className?: string;
    onOpenPicker?: () => void;
    onClosePicker?: () => void;
}

export class VanillaComponentsResolver {
    public static get instance() {
        return this._instance
    }

    public get DescriptionTooltip(): (props: PropsWithChildren<DescriptionTooltipProps>) => ReactElement {
        return this._descriptionTooltip
    }

    public get TabBar(): (props: TabBarProps) => ReactElement {
        return this._tabBar ??= getModule("game-ui/common/tabs/tabs.tsx", "TabBar");
    }

    public get Tab(): (props: TabProps) => ReactElement {
        return this._tab ??= getModule("game-ui/common/tabs/tabs.tsx", "Tab");
    }

    public get DialogStack(): Context<DialogStackValue> {
        return this._dialogStack ??= getModule("game-ui/common/panel/dialog/dialog.tsx", "DialogStack");
    }

    public get DialogClasses(): DialogClasses {
        return this._dialogClasses ??= getModule("game-ui/common/panel/dialog/dialog.module.scss", "classes");
    }

    public get Dialog(): (props: DialogProps) => ReactElement {
        return this._dialog ??= getModule("game-ui/common/panel/dialog/dialog.tsx", "Dialog");
    }

    public get DialogContext(): Context<DialogContextValue> {
        return this._dialogContext ??= getModule("game-ui/common/panel/dialog/dialog.tsx", "DialogContext");
    }

    public get Button(): (props: PropsWithChildren<ButtonProps>) => ReactElement {
        return this._button ??= getModule("game-ui/common/input/button/button.tsx", "Button");
    }

    public get DialogButtonClasses(): DialogButtonClasses {
        return this._dialogButtonClasses ??= getModule("game-ui/common/input/button/themes/dialog-button.module.scss", "classes");
    }

    public get InfoSectionFoldout(): (props: PropsWithChildren<InfoSectionFoldoutProps>) => ReactElement {
        return this._infoSectionFoldout ??= getModule("game-ui/game/components/selected-info-panel/shared-components/info-section/info-section-foldout.tsx", "InfoSectionFoldout");
    }

    // swatch + hue wheel picker used by the selected info panel's visual customization tab
    public get ColorCustomizeField(): (props: ColorCustomizeFieldProps) => ReactElement {
        return this._colorCustomizeField ??= getModule("game-ui/common/input/color-picker/color-field/color-field.tsx", "ColorCustomizeField");
    }

    private static _instance: VanillaComponentsResolver = new VanillaComponentsResolver();
    private _colorCustomizeField?: (props: ColorCustomizeFieldProps) => ReactElement;
    private _infoSectionFoldout?: (props: PropsWithChildren<InfoSectionFoldoutProps>) => ReactElement;
    private readonly _descriptionTooltip: (props: PropsWithChildren<DescriptionTooltipProps>) => ReactElement;
    private _tabBar?: (props: TabBarProps) => ReactElement;
    private _tab?: (props: TabProps) => ReactElement;
    private _dialogStack?: Context<DialogStackValue>;
    private _dialogClasses?: DialogClasses;
    private _dialog?: (props: DialogProps) => ReactElement;
    private _dialogContext?: Context<DialogContextValue>;
    private _button?: (props: PropsWithChildren<ButtonProps>) => ReactElement;
    private _dialogButtonClasses?: DialogButtonClasses;

    private constructor() {
        this._descriptionTooltip = getModule("game-ui/common/tooltip/description-tooltip/description-tooltip.tsx", "DescriptionTooltip");
    }
}
