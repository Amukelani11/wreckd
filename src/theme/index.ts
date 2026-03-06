export const colors = {
    background: '#F0EDE8',
    surface: '#FFFFFF',
    surfaceHover: '#FAFAF7',
    surfaceMuted: '#ECE7E1',
    border: '#E8E1D8',
    borderLight: '#F0E8DE',
    borderFocus: '#FF6B00',
    primary: '#FF6B00',
    primaryHover: '#E55F00',
    primaryLight: '#FFF3E8',
    primaryMuted: '#FFD4B3',
    textPrimary: '#111111',
    textSecondary: '#666666',
    textTertiary: '#989898',
    textInverse: '#FFFFFF',
    success: '#22C55E',
    successLight: '#ECFDF5',
    danger: '#EF4444',
    dangerLight: '#FEF2F2',
    warning: '#F59E0B',
    warningLight: '#FFFBEB',
    overlay: 'rgba(0,0,0,0.4)',
    skeleton: '#E8E1D8',
};

export const typography = {
    heading: {
        fontFamily: 'Rajdhani_700Bold',
    },
    headingMedium: {
        fontFamily: 'Rajdhani_600SemiBold',
    },
    body: {
        fontFamily: 'Inter_400Regular',
    },
    bodyMedium: {
        fontFamily: 'Inter_500Medium',
    },
    bodySemiBold: {
        fontFamily: 'Inter_600SemiBold',
    },
};

export const fontSize = {
    xs: 11,
    sm: 13,
    base: 15,
    md: 17,
    lg: 20,
    xl: 24,
    '2xl': 28,
    '3xl': 34,
    '4xl': 42,
};

export const spacing = {
    xs: 4,
    sm: 8,
    md: 12,
    base: 16,
    lg: 20,
    xl: 24,
    '2xl': 32,
    '3xl': 40,
    '4xl': 48,
};

export const borderRadius = {
    sm: 6,
    base: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 999,
};

export const shadows = {
    sm: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.04,
        shadowRadius: 3,
        elevation: 1,
    },
    base: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06,
        shadowRadius: 6,
        elevation: 2,
    },
    md: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.08,
        shadowRadius: 12,
        elevation: 4,
    },
    lg: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.1,
        shadowRadius: 20,
        elevation: 8,
    },
};

const theme = {
    colors,
    typography,
    fontSize,
    spacing,
    borderRadius,
    shadows,
};

export default theme;
