/**
 * Onboarding step 1 — Product tour (3 feature slides).
 * Uses a manual pager so we avoid heavy lib dependencies.
 */
import { View, Text, ScrollView, StyleSheet, useWindowDimensions, Pressable } from 'react-native';
import { useRef, useState } from 'react';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Colors, Spacing, Typography, responsive } from '@/theme';
import { Button } from '@/components/ui';
import { StepDots } from '@/components/ui/StepDots';

const SLIDES = [
  {
    emoji: '📏',
    color: Colors.primary[500],
    title: 'Distance protection',
    body: 'Gentle Guardian watches how close your child sits. If they get too close, the video pauses automatically until they move back.',
  },
  {
    emoji: '🍎',
    color: Colors.warning[500],
    title: 'No eating while watching',
    body: 'Eating while watching TV is a choking risk. With Premium, we detect food near the mouth and pause instantly.',
  },
  {
    emoji: '🔒',
    color: Colors.success[500],
    title: '100% private — on-device only',
    body: 'All analysis happens on your phone. No camera frames, no face data, and no detection signals ever leave your device.',
  },
];

export default function OnboardingWelcome() {
  const { width } = useWindowDimensions();
  const [slide, setSlide] = useState(0);
  const scrollRef = useRef<ScrollView>(null);

  const goTo = (index: number) => {
    scrollRef.current?.scrollTo({ x: index * width, animated: true });
    setSlide(index);
  };

  const handleNext = () => {
    if (slide < SLIDES.length - 1) {
      goTo(slide + 1);
    } else {
      router.push('/(onboarding)/create-profile');
    }
  };

  return (
    <View style={styles.container}>
      {/* Slides */}
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        scrollEnabled={false}
        style={{ flex: 1 }}
      >
        {SLIDES.map((s, i) => (
          <View key={i} style={[styles.slide, { width }]}>
            <View style={[styles.iconRing, { borderColor: s.color, backgroundColor: s.color + '22' }]}>
              <Text style={styles.emoji}>{s.emoji}</Text>
            </View>
            <Text style={styles.slideTitle}>{s.title}</Text>
            <Text style={styles.slideBody}>{s.body}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Controls */}
      <View style={[styles.controls, { maxWidth: responsive.maxContentWidth }]}>
        <StepDots total={SLIDES.length} current={slide} />
        <View style={styles.navRow}>
          {slide > 0 ? (
            <Pressable onPress={() => goTo(slide - 1)} hitSlop={12}>
              <Text style={styles.backText}>Back</Text>
            </Pressable>
          ) : (
            <View /> // spacer
          )}
          <Button
            label={slide === SLIDES.length - 1 ? 'Get started' : 'Next'}
            onPress={handleNext}
            style={styles.nextBtn}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background.primary,
    paddingBottom: Spacing[10],
  },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: responsive.screenPadding,
    gap: Spacing[6],
  },
  iconRing: {
    width: 128,
    height: 128,
    borderRadius: 64,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing[4],
  },
  emoji: { fontSize: 56 },
  slideTitle: {
    ...Typography.h2,
    color: Colors.text.primary,
    textAlign: 'center',
  },
  slideBody: {
    ...Typography.bodyLg,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 26,
    maxWidth: 340,
  },
  controls: {
    alignSelf: 'center',
    width: '100%',
    paddingHorizontal: responsive.screenPadding,
    gap: Spacing[6],
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backText: { ...Typography.body, color: Colors.text.secondary },
  nextBtn: { minWidth: 140 },
});
