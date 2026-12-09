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

import { ThemeIconListComponent } from './theme-icon-list.component'

describe('ThemeIconListComponent', () => {
  let component: ThemeIconListComponent
  let fixture: ComponentFixture<ThemeIconListComponent>

  // the component resolves ICON#VIEW/ICON#EDIT via UserService.hasPermission and the detail pane is
  // gated by *ocxIfPermission, so grant everything; lang$ feeds the accelerator's factories
  // (DynamicLocaleId, app initializer, TranslationConnectionService)
  const userServiceSpy = {
    hasPermission: jasmine.createSpy('hasPermission').and.resolveTo(true),
    lang$: new BehaviorSubject<string>('en')
  } as unknown as UserService

  // the detail pane previews the css icon class via the IconService (only for the current theme)
  const iconServiceSpy = jasmine.createSpyObj<IconService>('IconService', ['requestIcon'])

  function createIcons(count: number): Icon[] {
    return Array.from({ length: count }, (_, i) => ({
      id: 'id' + i,
      name: 'mdi:icon' + i,
      type: 'SVG',
      body: '<path d="M0 0"/>'
    }))
  }

  // the permission checks (*ocxIfPermission, hasViewPermission) resolve asynchronously, so wait
  // for stability before asserting on the rendered result
  async function setIcons(icons: Icon[]): Promise<void> {
    fixture.componentRef.instance['selectedIndex'].set(-1)
    fixture.componentRef.setInput('icons', icons)
    fixture.detectChanges()
    await fixture.whenStable()
    fixture.detectChanges()
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [
        ThemeIconListComponent,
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

    fixture = TestBed.createComponent(ThemeIconListComponent)
    component = fixture.componentInstance
    fixture.componentRef.setInput('isCurrentTheme', false)
    fixture.detectChanges()
  })

  it('should display a hint when there are no icons', async () => {
    await fixture.whenStable()
    fixture.detectChanges()

    expect(fixture.nativeElement.querySelector('#th_detail_icons_list_no_data_message')).toBeTruthy()
  })

  it('should display a tile with image and label without prefix for each icon', async () => {
    await setIcons(createIcons(2))

    const items = fixture.nativeElement.querySelectorAll('[id^="th_detail_icons_list_item_"]')
    expect(items).toHaveSize(2)
    expect(items[0].querySelector('img').getAttribute('src')).toContain('data:image/svg+xml')
    expect(items[0].textContent.trim()).toBe('icon0')
  })

  it('should wrap the icon body into an svg', async () => {
    await setIcons(createIcons(1))

    const src = fixture.nativeElement.querySelector('img').getAttribute('src') as string
    const svg = decodeURIComponent(src.substring(src.indexOf(',') + 1))
    expect(svg).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path d="M0 0"></path></svg>'
    )
  })

  it('should use the icon dimensions for the svg when they are given', async () => {
    await setIcons([{ id: 'x', name: 'mdi:sized', type: 'SVG', body: '<g/>', width: 24, height: 24 }])

    const src = fixture.nativeElement.querySelector('img').getAttribute('src') as string
    const svg = decodeURIComponent(src.substring(src.indexOf(',') + 1))
    expect(svg).toContain('viewBox="0 0 24 24"')
  })

  it('should display a placeholder when the icon has no body', async () => {
    const icon: Icon = { id: 'x', name: 'mdi:nobody', type: 'SVG', body: '<path d="M0 0"/>' }
    delete (icon as Partial<Icon>).body // the component tolerates incomplete data from the api
    await setIcons([icon])

    const item = fixture.nativeElement.querySelector('[id^="th_detail_icons_list_item_"]')
    expect(item.querySelector('img')).toBeNull()
    expect(item.querySelector('.pi-image')).toBeTruthy()
  })

  it('should handle an icon without name', async () => {
    const icon: Icon = { id: 'x', name: 'mdi:named', type: 'SVG', body: '<g/>' }
    delete (icon as Partial<Icon>).name // the component tolerates incomplete data from the api
    await setIcons([icon])

    expect(component.tiles()[0].name).toBe('')
    expect(component.tiles()[0].label).toBe('')
  })

  it('should show only the first page of the icons', async () => {
    await setIcons(createIcons(130))

    expect(component.tiles()).toHaveSize(60)
    expect(fixture.nativeElement.querySelector('#th_detail_icons_list_paginator')).toBeTruthy()
  })

  it('should show the next page when the page changes', async () => {
    await setIcons(createIcons(130))

    component.onPageChange({ first: 120, rows: 60 })

    expect(component.tiles()).toHaveSize(10)
    expect(component.tiles()[0].name).toBe('mdi:icon120')
  })

  it('should keep the page size when the page event has no rows', async () => {
    await setIcons(createIcons(130))

    component.onPageChange({})

    expect(component.first()).toBe(0)
    expect(component.rows()).toBe(60)
  })

  describe('icon selection', () => {
    // note: the tiles are sorted by name, so they are addressed by their (icon) id, not by position
    const icons: Icon[] = [
      {
        id: 'i1',
        name: 'mdi:home',
        type: 'SVG',
        body: '<path d="M0 0"/>',
        prefix: 'mdi',
        version: '7.4.47',
        locked: true,
        width: 24,
        height: 24
      },
      { id: 'i2', name: 'mdi:abacus', type: 'SVG', body: '<path d="M1 1"/>', prefix: 'mdi' }
    ]

    function tile(id: string): HTMLElement {
      return fixture.nativeElement.querySelector('#th_detail_icons_list_item_' + id) as HTMLElement
    }

    function detailValue(row: string): string {
      return (fixture.nativeElement.querySelector('#th_detail_icon_detail_value_' + row) as HTMLInputElement).value
    }

    function lockVisible(): boolean {
      return !!fixture.nativeElement.querySelector('#th_detail_icon_detail_lock')
    }

    function unlockVisible(): boolean {
      return !!fixture.nativeElement.querySelector('#th_detail_icon_detail_unlock')
    }

    it('should display the hint when no icon is selected', async () => {
      await setIcons(icons)

      expect(fixture.nativeElement.querySelector('#th_detail_icon_detail_hint')).toBeTruthy()
      expect(fixture.nativeElement.querySelector('#th_detail_icon_detail')).toBeNull()
    })

    it('should select the icon when its tile is clicked and show its details', async () => {
      await setIcons(icons)

      tile('i1').click()
      fixture.detectChanges()

      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeTrue()
      expect(fixture.nativeElement.querySelector('#th_detail_icon_detail')).toBeTruthy()
      expect(detailValue('name')).toBe('mdi:home')
      expect(detailValue('version')).toBe('7.4.47')
      expect(detailValue('size')).toBe('24 x 24')
      expect(detailValue('parent')).toBe('')
    })

    it('should reflect the locked state of the selected icon in the lock/unlock button', async () => {
      await setIcons(icons)

      tile('i1').click() // locked
      fixture.detectChanges()
      await fixture.whenStable() // the *ocxIfPermission gated buttons render asynchronously
      fixture.detectChanges()
      expect(unlockVisible()).toBeTrue()
      expect(lockVisible()).toBeFalse()

      tile('i2').click() // not locked
      fixture.detectChanges()
      await fixture.whenStable()
      fixture.detectChanges()
      expect(unlockVisible()).toBeFalse()
      expect(lockVisible()).toBeTrue()
    })

    it('should forward the changed locked state of the selected icon', async () => {
      const spy = jasmine.createSpy()
      fixture.componentRef.setInput('icons', icons)
      const sub = component.lockedChange.subscribe(spy)

      component.onLockedChange({ id: 'i1', prefix: 'mdi', locked: true })
      fixture.detectChanges()

      expect(spy).toHaveBeenCalledWith({ id: 'i1', prefix: 'mdi', locked: true })
      sub.unsubscribe()
    })

    it('should select the icon when its tile is activated with the keyboard', async () => {
      await setIcons(icons)

      const item = tile('i2')
      item.focus()
      item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      fixture.detectChanges()

      expect(item.classList.contains('th-icon-tile-selected')).toBeTrue()
      expect(fixture.nativeElement.querySelector('#th_detail_icon_detail')).toBeTruthy()
    })

    it('should show empty values for properties the icon does not have', async () => {
      await setIcons(icons)

      tile('i2').click()
      fixture.detectChanges()

      expect(tile('i2').classList.contains('th-icon-tile-selected')).toBeTrue()
      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeFalse()
      expect(detailValue('name')).toBe('mdi:abacus')
      expect(detailValue('size')).toBe('')
      expect(detailValue('parent')).toBe('')
      expect(detailValue('version')).toBe('')
    })

    it('should not highlight a tile when no icon is selected', async () => {
      await setIcons(icons)

      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeFalse()
      expect(tile('i2').classList.contains('th-icon-tile-selected')).toBeFalse()
    })

    it('should deselect the icon on next click', async () => {
      await setIcons(icons)

      tile('i1').click()
      fixture.detectChanges()
      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeTrue()

      tile('i1').click()
      fixture.detectChanges()
      expect(tile('i1').classList.contains('th-icon-tile-selected')).toBeFalse()
    })
  })
})
