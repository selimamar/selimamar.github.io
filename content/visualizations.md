---
title: "Visualization of Important Concepts"
description: "A visual guide to the main concepts featured in my research."
layout: "visualizations"
menus:
  main:
    parent: "projects"
    weight: 30
math: false

figures:
  - id: caustic
    title: Propagation of Singularities
    topic: Geometric Optics
    caption: >-
      The propagation of singularities theorem is a fundamental result in
      microlocal analysis. It states that
      singularities of a wave follow the geodesic flow in phase space or,
      more generally, the Hamiltonian flow of the corresponding classical
      system. It provides the main link by which we relate the classical
      dynamics of a system to its behavior. The following animation
      illustrates this by showing how a point on the wavefront follows a ray
      through a caustic. One should think of the dot as a highly oscillatory
      wave packet.
    key: [Selected ray, Moving wavefront]
    selector: Select a ray
    choices: [Upper, Axial, Lower]
    parameter: Time
    position: 660
  - id: sheets
    title: Wave Propagators
    topic: Two Frequency Sheets
    caption: >-
      Wave propagators are inverses of the wave operator that solve the wave
      equation under specific boundary conditions. The four propagators shown
      here correspond to the four different ways we can propagate singularities
      along the light cone. The retarded and advanced propagators always carry
      singularities forward and backward in time, respectively, while the
      Feynman and anti-Feynman propagators carry them in opposite directions
      depending on the sign of the temporal frequency σ.
    selector: Select a propagator
    choices: [Feynman, Anti-Feynman, Retarded, Advanced]
    parameter: Ray parameter
    position: 720

inverse_intro: >-
  Inverse problems are about recovering the properties of a medium from various
  physical measurements. For example, one can measure the travel time of rays
  as they cross the material (travel-time tomography) or the amplitude and
  phase of waves as they do the same (full-waveform inversion). Through
  mathematical operations on the measured data, we can infer the main features
  of the medium, such as its composition and defects. Microlocal analysis is
  particularly well adapted to studying these problems, since high-frequency
  wave packets often carry information in a clean way. Both problems are
  illustrated below.
inverse_problems:
  - id: tomography
    title: Travel-Time Tomography
    topic: From delays to a map
    key: [Slow regions, Reconstruction]
    selector: Number of slow regions
    control: Regions
    choices: [1, 2, 3]
    selected: 1
    parameter: Sweep
    position: 640
  - id: waveform
    title: Full-Waveform Inversion
    topic: From pulse to image
    key: [Source wave, Scattered wave]
    selector: Number of receivers
    control: Receivers
    choices: [1, 5, 15]
    selected: 1
    parameter: Time
    position: 574
---
