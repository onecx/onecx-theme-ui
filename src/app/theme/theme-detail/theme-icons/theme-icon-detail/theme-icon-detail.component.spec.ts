import { ComponentFixture, TestBed } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'
import { provideNoopAnimations } from '@angular/platform-browser/animations'
import { TranslateModule } from '@ngx-translate/core'
import { TranslateTestingModule } from 'ngx-translate-testing'
import { BehaviorSubject } from 'rxjs'

import { IconService, UserService } from '@onecx/angular-integration-interface'
import { provideAlwaysGrantPermissionChecker } from '@onecx/angular-utils'

import { Icon } from 'src/app/shared/generated'

import { ThemeIconDetailComponent } from './theme-icon-detail.component'

describe('ThemeIconDetailComponent', () => {
  let component: ThemeIconDetailComponent
  let fixture: ComponentFixture<ThemeIconDetailComponent>

  // the lock/unlock button is gated by *ocxIfPermission, which needs a UserService at the ROOT injector
  // (a component-level entry would shadow it); lang$ feeds the accelerator's factories
  // (DynamicLocaleId, app initializer, TranslationConnectionService)
  const userServiceSpy = {
    lang$: new BehaviorSubject<string>('en')
  } as unknown as UserService

  // the component previews the css icon class of the current theme via the IconService
  const iconServiceSpy = jasmine.createSpyObj<IconService>('IconService', ['requestIcon'])

  // the *ocxIfPermission gated buttons render asynchronously, so wait for stability
  async function setIcon(icon: Icon | undefined): Promise<void> {
    fixture.componentRef.setInput('icon', icon)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  // the permission check of *ocxIfPermission resolves in a later task than whenStable observes
  async function settle(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, 50))
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  function lockButton(): HTMLElement {
    return fixture.nativeElement.querySelector('#th_detail_icon_detail_lock') as HTMLElement
  }

  function unlockButton(): HTMLElement {
    return fixture.nativeElement.querySelector('#th_detail_icon_detail_unlock') as HTMLElement
  }

  // the id is on the p-button host, the clickable element is the inner button
  function click(selector: string): void {
    const host = fixture.nativeElement.querySelector(selector) as HTMLElement
    ;(host.matches('button') ? host : host.querySelector('button'))?.click()
    fixture.detectChanges()
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconDetailComponent,
        // TranslateModule.forRoot() puts TranslateStore + TranslateService into the root injector, where
        // the accelerator's eager TranslationConnectionService initializer resolves them
        TranslateModule.forRoot(),
        TranslateTestingModule.withTranslations({
          de: require('src/assets/i18n/de.json'),
          en: require('src/assets/i18n/en.json')
        }).withDefaultLanguage('en')
      ],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideNoopAnimations(),
        provideAlwaysGrantPermissionChecker(),
        { provide: UserService, useValue: userServiceSpy },
        { provide: IconService, useValue: iconServiceSpy }
      ]
    }).compileComponents()

    iconServiceSpy.requestIcon.calls.reset()
    iconServiceSpy.requestIcon.and.returnValue('')

    fixture = TestBed.createComponent(ThemeIconDetailComponent)
    component = fixture.componentInstance
    fixture.componentRef.setInput('isCurrentTheme', false)
  })

  it('should show a hint and no lock button when no icon is selected', async () => {
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail_hint')).toBeTruthy()
    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail')).toBeNull()
    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail_lock')).toBeNull()
    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail_unlock')).toBeNull()
    expect(component.rows()).toEqual([])
  })

  it('should display the name, version, parent and size of the icon', async () => {
    await setIcon({
      id: 'i1',
      name: 'mdi:home',
      type: 'regular',
      body: '<path d="M0 0"/>',
      version: '7.4.47',
      parent: 'mdi:root',
      width: 24,
      height: 24
    })

    const value = (row: string) =>
      (fixture.nativeElement.querySelector('#th_detail_icon_detail_value_' + row) as HTMLInputElement).value
    expect(value('name')).toBe('mdi:home')
    expect(value('version')).toBe('7.4.47')
    expect(value('parent')).toBe('mdi:root')
    expect(value('size')).toBe('24 x 24')
  })

  it('should show the unlock button with a thumbtack when the icon is locked', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', locked: true })
    await settle()

    expect(unlockButton()).toBeTruthy()
    expect(lockButton()).toBeNull()
    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail > div > .pi-thumbtack')).toBeTruthy()
  })

  it('should show the lock button when the icon is not locked', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', locked: false })
    await settle()

    expect(lockButton()).toBeTruthy()
    expect(unlockButton()).toBeNull()
    expect(fixture.nativeElement.querySelector('#th_detail_icon_detail > div > .pi-thumbtack')).toBeNull()
  })

  it('should show the lock button by default when the icon has no locked state', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' })
    await settle()

    expect(lockButton()).toBeTruthy()
    expect(unlockButton()).toBeNull()
  })

  it('should emit the unlock state when the unlock button is clicked', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', prefix: 'mdi', locked: true })
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)
    await settle()

    click('#th_detail_icon_detail_unlock')

    expect(spy).toHaveBeenCalledOnceWith({ id: 'i1', prefix: 'mdi', locked: false })
  })

  it('should emit the lock state when the lock button is clicked', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', prefix: 'mdi', locked: false })
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)
    await settle()

    click('#th_detail_icon_detail_lock')

    expect(spy).toHaveBeenCalledOnceWith({ id: 'i1', prefix: 'mdi', locked: true })
  })

  it('should not emit when manageLock is called without a selected icon', () => {
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)

    component.manageLock(true)

    expect(spy).not.toHaveBeenCalled()
  })

  it('should not request and not display the css preview when the theme is not the current one', async () => {
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' })
    await settle()

    expect(iconServiceSpy.requestIcon).not.toHaveBeenCalled()
    expect(component.getIconCSS()).toBeUndefined()
    expect(fixture.nativeElement.querySelector('span[aria-label="icon-css-class"]')).toBeNull()
  })

  it('should request the css icon class again when the theme becomes the current one', async () => {
    iconServiceSpy.requestIcon.and.returnValue('icon-css-class')
    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' })
    await settle()
    expect(iconServiceSpy.requestIcon).not.toHaveBeenCalled()

    fixture.componentRef.setInput('isCurrentTheme', true)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()

    expect(iconServiceSpy.requestIcon).toHaveBeenCalledOnceWith('mdi:home', 'svg')
    const cssSpan = fixture.nativeElement.querySelector('span[aria-label="icon-css-class"]') as HTMLElement
    expect(cssSpan.classList.contains('icon-css-class')).toBeTrue()
  })

  it('should show the css preview with the requested icon class for the current theme', async () => {
    iconServiceSpy.requestIcon.and.returnValue('icon-css-class')
    fixture.componentRef.setInput('isCurrentTheme', true)

    await setIcon({ id: 'i1', name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' })

    expect(iconServiceSpy.requestIcon).toHaveBeenCalledWith('mdi:home', 'svg')
    expect(component.getIconCSS()).toBe('icon-css-class')
    const cssSpan = fixture.nativeElement.querySelector('span[aria-label="icon-css-class"]') as HTMLElement
    expect(cssSpan.classList.contains('icon-css-class')).toBeTrue()
    expect(cssSpan.classList.contains('w-3rem')).toBeTrue()
  })

  it('should default to empty values when the icon has no id, name, type or locked state', async () => {
    const icon: Icon = { name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>', version: '1.0' }
    const partial = icon as Partial<Icon>
    delete partial.name
    delete partial.type // the component tolerates incomplete data from the api
    await setIcon(icon)

    expect(component.rows().find((r) => r.id === 'id')?.value).toBe('')
    expect(component.rows().find((r) => r.id === 'name')?.value).toBe('')
    expect(component.rows().find((r) => r.id === 'type')?.value).toBe('')
  })

  it('should default the id, prefix and locked value when they are missing', async () => {
    // an icon without id, prefix or locked state: the row values and the emitted event fall back to defaults
    const icon: Icon = { name: 'mdi:home', type: 'SVG', body: '<path d="M0 0"/>' }
    delete icon.id
    delete icon.prefix
    await setIcon(icon)
    const spy = jasmine.createSpy()
    component.lockedChange.subscribe(spy)
    await settle()

    click('#th_detail_icon_detail_lock')

    expect(component.rows().find((r) => r.id === 'id')?.value).toBe('')
    expect(component.rows().find((r) => r.id === 'prefix')?.value).toBe('')
    expect(spy).toHaveBeenCalledOnceWith({ id: '', prefix: '', locked: true })
  })
})
