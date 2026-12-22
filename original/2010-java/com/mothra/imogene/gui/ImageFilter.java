/**
 * 
 */
package com.mothra.imogene.gui;

import java.io.File;

import javax.imageio.ImageIO;
import javax.swing.filechooser.FileFilter;

import com.mothra.imogene.Util;

/**
 * @author Harley Davis
 * 
 */
public class ImageFilter extends FileFilter {
	
	static private String[] _extensions = null;
	
	public ImageFilter() {
		super();
		_extensions = ImageIO.getWriterFormatNames();
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see javax.swing.filechooser.FileFilter#accept(java.io.File)
	 */
	@Override
	public boolean accept(File f) {
		if (f.isDirectory()) {
			return true;
		}
		String extension = Util.getExtension(f);
		if (extension != null) {
			for (String ext : _extensions) {
				if (extension.equalsIgnoreCase(ext)) {
					return true;
				}
			}
		}
		return false;
	}

	/*
	 * (non-Javadoc)
	 * 
	 * @see javax.swing.filechooser.FileFilter#getDescription()
	 */
	@Override
	public String getDescription() {
		return "Image files";
	}

}
