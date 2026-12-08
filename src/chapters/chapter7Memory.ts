import type { ChapterContext, ChapterInstance } from '../engine/chapterManager';

function ageToday(birthday: string): string {
  const [birthYear, birthMonth, birthDay] = birthday.split('-').map(Number);
  const today = new Date();
  let years = today.getFullYear() - birthYear;
  let months = today.getMonth() + 1 - birthMonth;
  let days = today.getDate() - birthDay;
  if (days < 0) {
    months -= 1;
    days += new Date(today.getFullYear(), today.getMonth(), 0).getDate();
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }
  return `${years} years, ${months} months, ${days} days old today`;
}

/** Hanging photo memories, a shared selfie, and a quiet birthday finale. */
export function createChapter7Memory(ctx: ChapterContext): ChapterInstance {
  let root: HTMLElement | null = null;
  const cleanup: Array<() => void> = [];

  const init = () => {
    const { gsap } = ctx.libs;
    const photos = ctx.config.photos.slice(0, 5);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let stage: 'string' | 'ours' | 'final' = 'string';
    let changing = false;

    root = document.createElement('section');
    root.className = 'memory-gallery relative flex h-full w-full items-center justify-center overflow-y-auto overflow-x-hidden px-4 pt-6 pb-24 sm:px-8 sm:py-8';
    root.setAttribute('aria-label', 'Photo memories');
    const stars = document.createElement('div');
    stars.className = 'memory-gallery-stars pointer-events-none absolute inset-0';
    stars.setAttribute('aria-hidden', 'true');
    root.appendChild(stars);

    const gallery = document.createElement('div');
    gallery.className = 'memory-clothesline relative z-10 grid w-full max-w-[920px] grid-cols-3 gap-x-3 gap-y-5 sm:grid-cols-5 sm:gap-x-5';
    gallery.setAttribute('aria-label', 'Five photos on a string');
    const galleryHint = document.createElement('p');
    galleryHint.className = 'col-span-full mt-2 text-center font-display text-sm text-[#fff2de] sm:text-base';
    galleryHint.textContent = 'Tap each photo to see it in full';
    const photoButtons: HTMLButtonElement[] = [];

    const lightbox = document.createElement('div');
    lightbox.className = 'memory-lightbox fixed inset-0 z-40 flex items-center justify-center bg-black/90 backdrop-blur-md px-3 py-6 sm:px-6';
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('aria-label', 'Photo and memory');
    lightbox.style.display = 'none';
    const lightboxFrame = document.createElement('div');
    lightboxFrame.className = 'memory-photo-frame relative flex w-full max-w-[760px] flex-col items-center rounded-2xl border border-[#f4c97a]/45 bg-gradient-to-br from-[#14141a] to-[#07070a] p-3 pt-14 sm:p-5 sm:pt-16';
    const lightboxImage = document.createElement('img');
    lightboxImage.className = 'h-[min(58dvh,520px)] w-full rounded-lg bg-[#050507] object-contain';
    const lightboxCaption = document.createElement('p');
    lightboxCaption.className = 'px-2 pt-3 text-center font-display text-base leading-snug text-[#f8f6f0] sm:text-xl';
    const closeButton = document.createElement('button');
    closeButton.type = 'button';
    closeButton.className = 'glass-button-secondary absolute right-3 top-3 flex min-h-11 items-center justify-center rounded-full px-4 font-display text-sm text-[#f8f6f0] cursor-pointer hover:border-[#f4c97a]/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c97a]';
    closeButton.textContent = 'Close';
    closeButton.setAttribute('aria-label', 'Close photo');
    lightboxFrame.append(lightboxImage, lightboxCaption, closeButton);
    lightbox.appendChild(lightboxFrame);

    const closeLightbox = () => {
      lightbox.style.display = 'none';
      photoButtons.find((button) => button.dataset.open === 'true')?.focus();
      photoButtons.forEach((button) => { delete button.dataset.open; });
    };
    const onBackdropClick = (event: MouseEvent) => {
      if (event.target === lightbox) closeLightbox();
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && lightbox.style.display !== 'none') closeLightbox();
    };
    closeButton.addEventListener('click', closeLightbox);
    lightbox.addEventListener('click', onBackdropClick);
    window.addEventListener('keydown', onEscape);
    cleanup.push(
      () => closeButton.removeEventListener('click', closeLightbox),
      () => lightbox.removeEventListener('click', onBackdropClick),
      () => window.removeEventListener('keydown', onEscape),
    );

    photos.forEach((photo, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'memory-pin memory-photo-frame relative mx-auto w-full max-w-[146px] rounded-[4px] bg-gradient-to-b from-[#faf6ee] to-[#efe6d5] p-1.5 pb-4 text-left opacity-0 sm:p-2 sm:pb-5';
      button.style.transformOrigin = '50% 0%';
      button.setAttribute('aria-label', `Open photo ${index + 1}: ${photo.caption}`);
      const peg = document.createElement('span');
      peg.className = 'memory-peg pointer-events-none absolute left-1/2 top-[-9px] z-10 h-5 w-3 -translate-x-1/2 rounded-[2px] bg-[#b88750] shadow-md';
      peg.setAttribute('aria-hidden', 'true');
      const image = document.createElement('img');
      image.src = photo.url;
      image.alt = '';
      image.loading = 'eager';
      image.className = 'aspect-[4/5] w-full bg-[#281c27] object-cover';
      button.append(peg, image);
      const onOpen = () => {
        ctx.audio.playSfx('polaroid');
        ctx.audio.speak(photo.caption);
        lightboxImage.src = photo.url;
        lightboxImage.alt = photo.caption;
        lightboxCaption.textContent = photo.caption;
        button.dataset.open = 'true';
        lightbox.style.display = 'flex';
        closeButton.focus();
        gsap.fromTo(lightboxFrame, { opacity: 0, y: 14, scale: 0.96 }, {
          opacity: 1, y: 0, scale: 1,
          duration: reducedMotion ? 0 : 0.35,
          ease: 'power2.out',
        });
      };
      button.addEventListener('click', onOpen);
      cleanup.push(() => button.removeEventListener('click', onOpen));
      photoButtons.push(button);
      gallery.appendChild(button);
    });
    gallery.appendChild(galleryHint);

    const oursStage = document.createElement('div');
    oursStage.className = 'relative z-10 w-full max-w-[680px]';
    oursStage.style.display = 'none';
    const oursFrame = document.createElement('div');
    oursFrame.className = 'memory-photo-frame rounded-[5px] bg-[#f3e8d5] p-2.5 pb-5 sm:p-3 sm:pb-6';
    const oursImage = document.createElement('img');
    oursImage.src = '/memories/ours.jpeg';
    oursImage.alt = 'Our selfie together';
    oursImage.className = 'max-h-[60dvh] w-full bg-[#281c27] object-contain';
    const oursCaption = document.createElement('p');
    oursCaption.className = 'px-2 pt-4 text-center font-display text-base text-[#442c32] sm:text-xl';
    oursCaption.textContent = 'ekloti picture we have together till now';
    oursFrame.append(oursImage, oursCaption);
    oursStage.appendChild(oursFrame);

    const finalStage = document.createElement('div');
    finalStage.className = 'memory-finale relative z-10 flex w-full max-w-[920px] flex-col items-center gap-3 sm:gap-5';
    finalStage.style.display = 'none';
    const birthdayWish = document.createElement('h1');
    birthdayWish.className = 'font-display text-center text-3xl leading-tight text-[#fff2de] sm:text-5xl';
    birthdayWish.textContent = `Happy Birthday, ${ctx.config.friendName}.`;
    finalStage.appendChild(birthdayWish);

    const finaleLayout = document.createElement('div');
    finaleLayout.className = 'finale-composition';
    const photoSides = document.createElement('div');
    photoSides.className = 'finale-photos';
    const fivePhotos = document.createElement('div');
    fivePhotos.className = 'finale-portraits';
    photos.forEach((photo) => {
      const photoFrame = document.createElement('div');
      photoFrame.className = 'memory-photo-frame rounded-[2px] bg-[#f3e8d5] p-1 pb-2';
      const image = document.createElement('img');
      image.src = photo.url;
      image.alt = photo.caption;
      image.loading = 'lazy';
      image.className = 'memory-finale-photo w-full bg-[#281c27] object-contain';
      photoFrame.appendChild(image);
      fivePhotos.appendChild(photoFrame);
    });
    photoSides.appendChild(fivePhotos);
    const sharedFrame = document.createElement('div');
    sharedFrame.className = 'finale-together';
    const sharedImage = document.createElement('img');
    sharedImage.src = '/memories/ours.jpeg';
    sharedImage.alt = 'Our selfie together';
    sharedImage.className = 'finale-shared-image';
    sharedFrame.appendChild(sharedImage);
    photoSides.appendChild(sharedFrame);
    finaleLayout.appendChild(photoSides);

    const peopleGrid = document.createElement('div');
    peopleGrid.className = 'finale-friends';
    ['maya', 'yukti', 'reena', 'disha', 'sneha', 'tammana'].forEach((name) => {
      const person = document.createElement('div');
      person.className = 'flex flex-col items-center gap-1 text-center';
      const portrait = document.createElement('img');
      portrait.src = `/people/${name}.PNG`;
      portrait.alt = name[0].toUpperCase() + name.slice(1);
      portrait.className = 'h-12 w-12 rounded-full border-2 border-[#f0bd78]/75 bg-[#281c27] object-cover shadow-lg sm:h-14 sm:w-14';
      const speech = document.createElement('span');
      speech.className = 'rounded-xl border border-[#f0bd78]/35 bg-[#271820]/85 px-1.5 py-1 font-display text-[9px] leading-tight text-[#fff2de] sm:text-[10px]';
      speech.textContent = name === 'tammana' ? 'This is the end. That’s it.' : 'Happy Birthday!';
      person.append(portrait, speech);
      peopleGrid.appendChild(person);
    });
    finaleLayout.appendChild(peopleGrid);
    finalStage.appendChild(finaleLayout);

    const ageLine = document.createElement('p');
    ageLine.className = 'font-display text-center text-lg text-[#f0bd78] sm:text-2xl';
    ageLine.textContent = ageToday(ctx.config.birthdayDate);
    finalStage.appendChild(ageLine);

    const finalNoteCard = document.createElement('div');
    finalNoteCard.className =
      'glass-card w-full max-w-[680px] rounded-2xl px-4 py-4 sm:px-6 sm:py-5 text-left flex flex-col gap-2.5';
    const finalNoteTitle = document.createElement('p');
    finalNoteTitle.className = 'font-display text-xs sm:text-sm font-semibold tracking-wider uppercase text-[#f4c97a]';
    finalNoteTitle.textContent = 'Last Note · Wrapping Up';
    finalNoteCard.appendChild(finalNoteTitle);

    const finalPointers = [
      "dekh yaar yeah photo chura lie mene teri uske lie sorry but tere lie hi kiya that's okay",
      'and photo to achi wali kuch or bhi thi purani mere paas teri pr ab vo ghr pe stored hai drive me',
      'Phone me recharge nhi tha call krne ka',
      'BTW Happy Birthday',
      'Partyyy bhai bhai partieee',
    ];
    const finalList = document.createElement('ol');
    finalList.className = 'flex flex-col gap-1.5 text-xs sm:text-sm leading-relaxed text-[#f8f6f0]';
    finalPointers.forEach((line, idx) => {
      const li = document.createElement('li');
      li.className = 'flex items-start gap-2';
      li.innerHTML = `<span class="font-display font-bold text-[#f4c97a] shrink-0">${idx + 1}.</span><span>${line}</span>`;
      finalList.appendChild(li);
    });
    finalNoteCard.appendChild(finalList);
    finalStage.appendChild(finalNoteCard);

    const guide = document.createElement('button');
    guide.type = 'button';
    guide.className = 'glass-button-secondary cake-photo-guide absolute right-3 sm:right-8 z-20 flex items-center gap-2 rounded-2xl border border-[#f4c97a]/55 p-2 pr-3 text-left shadow-[0_12px_35px_rgba(0,0,0,0.75)] backdrop-blur-md cursor-pointer hover:border-[#ffe0aa] transition-transform duration-150 hover:scale-105 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f4c97a]';
    guide.style.display = 'none';
    const guidePhoto = document.createElement('img');
    guidePhoto.src = '/people/tammana.PNG';
    guidePhoto.alt = '';
    guidePhoto.className = 'h-12 w-12 shrink-0 rounded-xl border border-[#f0bd78]/70 object-cover';
    const guideText = document.createElement('span');
    guideText.className = 'font-display text-xs leading-snug text-[#fff2de]';
    guideText.textContent = 'Move ahead';
    guide.setAttribute('aria-label', 'Move ahead to our photo');
    guide.append(guidePhoto, guideText);

    root.append(gallery, oursStage, finalStage, guide, lightbox);
    ctx.overlayHost.appendChild(root);
    ctx.setPhase('photo-string');

    photoButtons.forEach((button, index) => {
      const restRot = (index % 3 - 1) * 3;
      gsap.fromTo(button, { opacity: 0, y: -45, rotation: index % 2 ? 8 : -7 }, {
        opacity: 1, y: 0, rotation: restRot,
        duration: reducedMotion ? 0 : 0.75,
        delay: reducedMotion ? 0 : 0.25 + index * 0.28,
        ease: 'back.out(1.4)',
        onComplete: () => {
          if (!reducedMotion) {
            gsap.to(button, {
              rotation: restRot + (index % 2 === 0 ? 1.8 : -1.8),
              duration: 2.6 + index * 0.25,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut',
            });
          }
          if (index === photos.length - 1) {
            guide.style.display = 'flex';
            gsap.fromTo(guide, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: reducedMotion ? 0 : 0.45 });
          }
        },
      });
    });

    const showStage = (from: HTMLElement, to: HTMLElement, nextStage: 'ours' | 'final') => {
      if (changing) return;
      changing = true;
      gsap.to(from, {
        opacity: 0, y: -14, scale: 0.97, duration: reducedMotion ? 0 : 0.34, ease: 'power2.in',
        onComplete: () => {
          from.style.display = 'none';
          to.style.display = nextStage === 'final' ? 'flex' : 'block';
          stage = nextStage;
          ctx.setPhase(nextStage);
          if (nextStage === 'ours') {
            guideText.textContent = 'Move ahead';
            guide.setAttribute('aria-label', 'Show the birthday finale');
            ctx.audio.speak(oursCaption.textContent || '');
          } else {
            guide.style.display = 'none';
            ctx.audio.playSfx('finale');
            ctx.audio.speak(`Happy Birthday, ${ctx.config.friendName}!`);
          }
          gsap.fromTo(to, { opacity: 0, y: 18, scale: 0.96 }, {
            opacity: 1, y: 0, scale: 1,
            duration: reducedMotion ? 0 : 0.65,
            ease: 'power3.out',
            onComplete: () => { changing = false; },
          });
          if (nextStage === 'final' && !reducedMotion) {
            gsap.fromTo(birthdayWish, { opacity: 0, y: -12, scale: 0.94 }, { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'back.out(1.4)' });
            gsap.fromTo(fivePhotos.children, { opacity: 0, scale: 0.85, y: 12 }, { opacity: 1, scale: 1, y: 0, duration: 0.55, stagger: 0.08, delay: 0.15, ease: 'back.out(1.4)' });
            gsap.fromTo(sharedFrame, { opacity: 0, scale: 0.9, rotation: -6 }, { opacity: 1, scale: 1, rotation: -2, duration: 0.65, delay: 0.35, ease: 'back.out(1.4)' });
            gsap.fromTo(peopleGrid.children, { opacity: 0, y: 14, scale: 0.88 }, { opacity: 1, y: 0, scale: 1, duration: 0.5, stagger: 0.07, delay: 0.45, ease: 'back.out(1.4)' });
            gsap.fromTo(ageLine, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.55, delay: 0.75, ease: 'power2.out' });
            gsap.fromTo(finalNoteCard, { opacity: 0, y: 14, scale: 0.97 }, { opacity: 1, y: 0, scale: 1, duration: 0.6, delay: 0.9, ease: 'power3.out' });
            gsap.fromTo(finalList.children, { opacity: 0, x: -8 }, { opacity: 1, x: 0, duration: 0.4, stagger: 0.1, delay: 1.05, ease: 'power2.out' });
          }
        },
      });
    };
    const onGuideClick = () => {
      if (lightbox.style.display !== 'none') return;
      ctx.audio.playSfx('click');
      if (stage === 'string') showStage(gallery, oursStage, 'ours');
      else if (stage === 'ours') showStage(oursStage, finalStage, 'final');
    };
    guide.addEventListener('click', onGuideClick);
    cleanup.push(() => guide.removeEventListener('click', onGuideClick));
  };

  const destroy = () => {
    cleanup.forEach((remove) => remove());
    cleanup.length = 0;
    if (root) ctx.libs.gsap.killTweensOf(root.querySelectorAll('*'));
    root?.remove();
    root = null;
  };

  return { init, destroy };
}
