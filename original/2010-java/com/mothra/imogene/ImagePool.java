/**
 * 
 */
package com.mothra.imogene;

import java.io.File;
import java.io.FilenameFilter;

/**
 * @author Harley Davis
 *
 */
public class ImagePool extends Pool<File> {
	
	private static FilenameFilter _FILTER = new ImageFileFilter();
	
	/**
	 * Add file with given name to the pool.
	 * @param fileName
	 * @param value
	 */
	public void addFile(String fileName, int weight) {
		File f = new File(fileName);
		this.add(f, weight);
	}
	
	/**
	 * Add all the image files in a directory to the pool.
	 * @param dirName
	 * @param value
	 * @return Number of files added.  -1 if error (name not directory)
	 */
	public int addDirectory(String dirName, int weight, boolean recursive) {
		int result = 0;
		File d = new File(dirName);
		if (!d.isDirectory()) {
			Util.error("*** ImagePool.addDirectory: Not a directory: " + dirName);
			result = -1;
		} else {
			for (File f : d.listFiles(_FILTER)) {
				this.add(f, weight);
				result++;
			}
			if (recursive) {
				for (File f2 : d.listFiles()) {
					if (f2.isDirectory()) {
						result += addDirectory(f2.getAbsolutePath(), weight, recursive);
					}
				}
			}
		}
		return result;
	}

}
