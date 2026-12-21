import React, { useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WELCOME_VIDEO } from './data';

/** Video de fondo en la app del celular. La web usa BgVideo.web.tsx. */
export default function BgVideo() {
  const player = useVideoPlayer(WELCOME_VIDEO, (p) => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  const videoIn = useRef(new Animated.Value(0)).current;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: videoIn }]}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
        onFirstFrameRender={() => Animated.timing(videoIn, { toValue: 1, duration: 700, useNativeDriver: true }).start()}
      />
    </Animated.View>
  );
}
